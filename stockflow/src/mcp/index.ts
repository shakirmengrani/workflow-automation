import { Express, Request, Response } from 'express'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { CallToolResult, Implementation, isInitializeRequest } from '@modelcontextprotocol/sdk/types.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { loadSkillFiles } from '../helper/yaml.loader'
import { randomUUID } from 'crypto'
import { Db } from '../db'
import { RlsContext } from '../middleware/rls'
import { executeFunction } from '../runtime'

const transports: Record<string, StreamableHTTPServerTransport> = {}


function createMCPServer(info: Implementation, db: Db, rlsContext?: RlsContext) {
    const server = new McpServer(info, { capabilities: { logging: {} } })
    // Register tools from skill files
    const skills = loadSkillFiles()
    for (const skill of skills) {
        server.registerTool(skill.name, { ...skill },
            async (extra: any): Promise<CallToolResult> => {
                const result = await executeFunction(db, skill.name, extra, rlsContext);
                return { content: [{ type: 'text', text: JSON.stringify(result) }], isError: false }
            }
        )
    }
    return server;
}

export function MCP(app: Express, info: Implementation) {
    app.use('/mcp', (_req: Request, res: Response, next: Function) => {
        _req.headers['accept'] = 'application/json, text/event-stream'
        next()
    })
    app.post('/mcp', async (req: Request, res: Response) => {
        try {
            const sessionId = req.headers['mcp-session-id'] as string | undefined
            let transport: StreamableHTTPServerTransport
            // ── Existing session ──────────────────────────────────────────────────
            if (sessionId && transports[sessionId]) {
                transport = transports[sessionId]
                await transport.handleRequest(req, res, req.body)
                return
            }

            // ── New session (must be an initialize request) ───────────────────────
            if (!sessionId && isInitializeRequest(req.body)) {
                transport = new StreamableHTTPServerTransport({
                    enableJsonResponse: true,
                    sessionIdGenerator: () => randomUUID(),
                    onsessioninitialized: (newSessionId: string) => {
                        console.log(`Session initialized: ${newSessionId}`)
                        transports[newSessionId] = transport
                    },
                    onsessionclosed: (sessId: string) => {
                        console.log(`Session closed: ${sessId}`)
                    }
                })

                // Clean up transport when session closes
                transport.onclose = () => {
                    const sid = Object.keys(transports).find(k => transports[k] === transport)
                    if (sid) {
                        console.log(`Session closed: ${sid}`)
                        delete transports[sid]
                    }
                }
                await createMCPServer(info, res.locals.db, res.locals.rls).connect(transport)
                await transport.handleRequest(req, res, req.body)
                return
            }

            // ── Bad request ───────────────────────────────────────────────────────
            res.status(400).json({
                jsonrpc: '2.0',
                error: { code: -32_000, message: 'Bad Request: No valid session ID provided' },
                id: null,
            })

        } catch (err) {
            console.error('MCP error:', err)
            if (!res.headersSent) {
                res.status(500).json({
                    jsonrpc: '2.0',
                    error: { code: -32_603, message: 'Internal server error' },
                    id: null,
                })
            }
        }
    })
}