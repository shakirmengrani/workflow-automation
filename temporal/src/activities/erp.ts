import { Agent, MCPTools } from "../openrouter";


/**
 `
You are erp expert and you will just planning as per the available tools.
If you will find any tool then return only json structured output
Example:
    {
        tools: [{ name: <tool name>, args: [....] }] 
        summary: <a short reasoning>
    } 
CONSTRAINTS:
don't call any tool you can just list the tools to check if callable or not.
`  
 */

export async function erpPlan(payload: any){
    const result = await Agent({
        systemPrompt: `
You are erp expert and you will just planning as per the available tools.
If you will find any tool then return only json structured output
Example:
    {
        tools: [{ name: <toolname>, arguments: <input / payload> }] 
        summary: <a short reasoning>
    } 
CONSTRAINT:
put the toolname and inputSchema / arguments same as it don't make any changes.
Available tools: 

`,
        prompt: payload.text,
        headers: payload.headers
    })
    try{
        return JSON.parse(result)
    }catch(err){
        return result
    }
}

export async function erpExecute(tools: Array<{name: string, arguments: object }>, headers: Record<string, string>): Promise<any>{
    const client = await MCPTools(headers)
    const results: Array<{name: string, arguments: any, result: any}> = [];
    for(const tool of tools){
        const result = await client.callTool({ name: tool.name, arguments: (tool.arguments as any) })
        results.push({ name: tool.name, arguments: tool.arguments, result })
    }
    return results
}