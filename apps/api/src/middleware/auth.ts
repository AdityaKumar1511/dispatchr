import { apiKeys, type Database, eq, teams } from "@dispatchr/db";
import type { MiddlewareHandler } from "hono";
import { jsonError } from "../lib/errors.js";
import { hashApiKey } from "../lib/keys.js";
import type { AppEnv } from "../types.js";

export function createAuthMiddleware(db: Database): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const authHeader = c.req.header("Authorization");

    if (!authHeader) {
      return jsonError(
        c,
        401,
        "missing_api_key",
        "Missing API key in the authorization header.",
      );
    }

    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match || !match[1]) {
      return jsonError(
        c,
        401,
        "missing_api_key",
        "Invalid authorization header format. Expected: Bearer <api_key>.",
      );
    }

    const token = match[1].trim();
    if (!token.startsWith("re_")) {
      return jsonError(c, 401, "invalid_api_key", "API key is invalid.");
    }

    const keyHash = hashApiKey(token);

    const rows = await db
      .select({
        apiKey: apiKeys,
        team: teams,
      })
      .from(apiKeys)
      .innerJoin(teams, eq(apiKeys.teamId, teams.id))
      .where(eq(apiKeys.keyHash, keyHash))
      .limit(1);

    const record = rows[0];
    if (!record) {
      return jsonError(c, 401, "invalid_api_key", "API key is invalid.");
    }

    c.set("apiKey", record.apiKey);
    c.set("team", record.team);

    try {
      await db
        .update(apiKeys)
        .set({ lastUsedAt: new Date() })
        .where(eq(apiKeys.id, record.apiKey.id));
    } catch (err) {
      console.error("[api] Failed to update api_keys.last_used_at:", err);
    }

    await next();
  };
}

export const requireFullPermission: MiddlewareHandler<AppEnv> = async (
  c,
  next,
) => {
  const apiKey = c.get("apiKey");
  if (apiKey.permission !== "full") {
    return jsonError(
      c,
      403,
      "restricted_api_key",
      "This API key is restricted to sending emails only.",
    );
  }
  await next();
};
