import { Router, Request, Response } from 'express'
import { Client, Connection } from '@temporalio/client';
import * as workflows from '../workflows';
import { nanoid } from 'nanoid'
const router = Router()

async function getClient(): Promise<Client> {
    const connection = await Connection.connect({ address: process.env.TEMPORAL_HOST });
    const client = new Client({ connection });
    return client;
}

router.post("/:workflow", async (req: Request, res: Response) => {
    const body = req.body;
    const client = await getClient();
    const flow = Object.keys(workflows)
        .filter((x: any) => (workflows as any)[x]?.type !== "signal")
        .find(x => (x).toLowerCase() === req.params["workflow"].toString().toLowerCase());
    if (flow) {
        const task = await client.workflow.start(flow, {
            taskQueue: process.env.TEMPORAL_TASK_QUEUE || "hello-world",
            workflowId: `${flow}-${nanoid()}`,
            args: [{...body, headers: req.headers}]
        })
        res.status(200).json({
            message: "task executed",
            workflowId: task.workflowId
        })
        return;
    }
    res.status(404).json({ "error": "workflow not found" })
})

router.post("/:workflowId/respond", async (req: Request, res: Response) => {
    try{
        const body = req.body;
        const client = await getClient();
        const flow = client.workflow.getHandle((req.params["workflowId"] as string))
        const state = await flow.describe()
        if(state.status.name === "RUNNING"){
            const signal = Object.keys(workflows)
                .filter((x: any) => (workflows as any)[x]?.type === "signal")
                .find(x => ((workflows as any)[x]?.name).toLowerCase() === body["signal"].toString().toLowerCase());
            if (signal) {
                flow.signal(body.signal, body.text)
                res.status(201).json({ "message": "signal sent" })
                return;
            }
            res.status(404).json({ "error": "signal not found" })
            return;
        }
        res.status(400).json({"error": `Workflow is ${state.status.name.toLowerCase()} state`})
    }catch(err){
        res.status(500).json({ "error": err })
    }
})


router.get("/:workflowId/result", async (req: Request, res: Response) => {
    try{
        const client = await getClient();
        const flow = client.workflow.getHandle((req.params["workflowId"] as string))
        const state = await flow.describe()
        const result = await flow.result()
        res.json({result})
    }catch(err){
        res.status(500).json({"error": err})
    }
    
})

export default router;