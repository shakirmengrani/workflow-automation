import type { PoolClient } from "pg";
import type { Request } from "express";
import jwt from 'jsonwebtoken'

const parseHeaderValue = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : undefined;

export type RlsContext = {
  claims: Record<string, unknown>;
  userId?: string;
  role: string;
};

export const getRlsContext = (req: Request): RlsContext => {
  const rawClaims = parseHeaderValue(req.headers["x-claims"]);
  if (rawClaims) {
    try {
      const claims = JSON.parse(rawClaims) as Record<string, unknown>;
      const userId = typeof claims.sub === "string" ? claims.sub : undefined;
      const role = typeof claims.role === "string" ? claims.role : process.env.DATABASE_ROLE || "anon";
      return { claims, userId, role };
    } catch {
      throw new Error("Invalid JSON in x-claims header");
    }
  }

  let userId = parseHeaderValue(req.headers["x-auth-request-user"]);
  const role = parseHeaderValue(req.headers["x-user-role"]) ?? "anon";
  const email = parseHeaderValue(req.headers["x-auth-request-email"]);

  const authJWT = parseHeaderValue(req.headers["authorization"]);
  if(authJWT && (userId || "").length <= 0){
    const user = jwt.verify(authJWT.replace("Bearer", "").trim(), process.env.JWT_SECRET!)
    userId = (user as any)?.sub
  }
  console.log("userId", userId)
  const claims: Record<string, unknown> = { role };
  if (userId) claims.sub = userId;
  if (email) claims.email = email;

  return { claims, userId, role };
};

export const applyRls = async (client: PoolClient, ctx: RlsContext) => {
  const claimsJson = JSON.stringify(ctx.claims);
  await client.query("SET ROLE anon")
  await client.query(
    "select set_config('request.jwt.claims', $1, false), set_config('request.jwt.claim.sub', $2, false), set_config('request.jwt.claim.role', $3, false)",
    [claimsJson, ctx.userId ?? "", ctx.role || process.env.DATABASE_ROLE],
  );
};
