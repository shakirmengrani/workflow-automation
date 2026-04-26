import type { RequestHandler } from "express";
import { pool, createRequestDb } from "../db";
import { applyRls, getRlsContext, type RlsContext } from "./rls";

export const withDb: RequestHandler = async (req, res, next) => {
  const client = await pool.connect();
  let released = false;
  const release = async () => {
    if (released) return;
    released = true;
    try {
      await client.query("RESET ALL");
    } finally {
      client.release();
    }
  };

  res.on("finish", release);
  res.on("close", release);

  try {
    const rlsContext = (res.locals.rls as RlsContext | undefined) ?? getRlsContext(req);
    await applyRls(client, rlsContext)
    res.locals.db = createRequestDb(client);
    res.locals.rls = rlsContext;
    next();
  } catch (err) {
    release();
    next(err);
  }
};
