import express, { Request, Response } from "express";
import cors from "cors";
import { withDb } from "./middleware/withDb";
import { compileQuery, Query } from "./helper/query.model";
import { Db } from "./db";
import { executeFunction } from "./runtime";
import { MCP } from "./mcp";

const app = express();

app.use(cors());
app.use(express.json());
app.use(withDb);

MCP(app, {name: "Stockflow Server", version: "1.0.0"})

app.get("/api", (req: Request, res: Response) => {
  res.json({ "message": "Hello, welcome to stockflow!" });
});

app.post("/api/rpc", async (req: Request, res: Response) => {
  const { operation, params }: { operation: string, params: any } = req.body;
  const result = await executeFunction(res.locals.db, operation, params, res.locals.rls);
  res.jsonp(result);
})

app.post("/api/query", async (req: Request, res: Response) => {
  const db = res.locals.db as Db;
  const body: Query = req.body;
  const data = await compileQuery(db, body);
  res.json({ data })
})

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

app.listen(PORT, () => {
  console.log(`StockFlow API is running on port ${PORT}`);
});

