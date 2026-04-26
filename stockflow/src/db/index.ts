import { Pool, type PoolClient } from "pg";
import { drizzle, NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import { PgTransaction } from "drizzle-orm/pg-core";
import { ExtractTablesWithRelations } from "drizzle-orm";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const createRequestDb = (client: PoolClient) => drizzle(client, { schema });
export type Db = ReturnType<typeof createRequestDb>;
export type Transaction = PgTransaction<NodePgQueryResultHKT, typeof schema, ExtractTablesWithRelations<typeof schema>>;
