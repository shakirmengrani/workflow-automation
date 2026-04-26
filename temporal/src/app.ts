import express, { Request, Response } from "express";
import cors from "cors";
import workflow from './client'


const app = express();
app.use(cors());
app.use(express.json());
app.use(workflow)
app.use("/", async (req: Request, res: Response) => {
    res.status(200).send("OK")
})
const PORT = process.env.WORKFLOW_PORT || 80
app.listen(80, () => {
    console.log(`Workflow API is running on port ${PORT}`);
})