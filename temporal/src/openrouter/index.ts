import { ChatOpenAI } from "@langchain/openai";
import { createAgent, HumanMessage, SystemMessage, tool } from "langchain";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { z } from 'zod'

interface ChatParams {
    systemPrompt: string
    prompt: string
    headers: Record<string, string>
}


function GetModel() {
    const model = new ChatOpenAI({
        model: "stepfun/step-3.5-flash:free", // or any OpenRouter model
        temperature: 0.8,
        streaming: true,
        configuration: {
            baseURL: "https://openrouter.ai/api/v1",
        },
    });
    return model;
}


export async function MCPTools(headers: Record<string, string>) {
    const mcpClient = new Client({ name: "erp-agent", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(
        new URL("http://stockflow:3000/mcp"), {
        requestInit: {
            headers: {
                "authorization": headers["authorization"] || "",
                "cookie": headers["cookie"] || ""
            }
        }
    });
    await mcpClient.connect(transport);
    return mcpClient;
}

async function createReactAgent(systemPrompt: string, headers: Record<string, string>) {
    const mcp = await MCPTools(headers)
    const _toolsList = await mcp.listTools()
    const tools = _toolsList.tools.map(x => tool(async (input: any) => {
        const validateParams = z.fromJSONSchema(x.inputSchema as any).safeParse(input);
        if (validateParams.success) {
            const result = await mcp.callTool({ name: x.name, arguments: input })
            return result;
        } else {
            throw new Error(JSON.stringify(validateParams.error))
        }
    }, {
        name: x.name,
        description: x.description,
        schema: x.inputSchema
    }))
    systemPrompt += _toolsList.tools.toString()
    return createAgent({ model: GetModel(), tools: [], systemPrompt })
}


export async function Agent(params: ChatParams): Promise<any> {
    try {
        const agent = await createReactAgent(params.systemPrompt, params.headers);
        const results = await agent.invoke({
            messages: [new HumanMessage(params.prompt)]
        })
        const msgs = results.messages;
        return msgs[msgs.length - 1].content
    } catch (err: any) {
        throw new Error(err.message)
    }
}

export async function Chat(params: ChatParams): Promise<string> {
    try {
        const results = await GetModel().invoke([
            new SystemMessage(params.systemPrompt),
            new HumanMessage(params.prompt)
        ])
        return results.content.toString()
    } catch (err: any) {
        throw new Error(err.message)
    }
}
