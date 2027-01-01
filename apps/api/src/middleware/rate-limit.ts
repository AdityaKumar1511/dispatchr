import { apiKeyRateLimits, type Database, eq, sql, teamRateLimits } from "@dispatchr/db";
import type { MiddlewareHandler } from "hono";
import { jsonError } from "../lib/errors.js";
import type { AppEnv } from "../types.js";

export interface RateLimitConfig {
  limit: number;
  teamLimit: number;
  windowSeconds: number;
  enabled: boolean;
}

export function getRateLimitConfig(): RateLimitConfig {
  const limit = Math.max(1, Number(process.env.RATE_LIMIT_PER_API_KEY ?? 100) || 100);
  const teamLimit = Math.max(
    1,
    Number(process.env.RATE_LIMIT_PER_TEAM ?? Math.max(limit * 3, 300)) || 300,
  );
  const windowSeconds = Math.max(
    1,
    Number(process.env.RATE_LIMIT_WINDOW_SECONDS ?? 60) || 60,
  );
  const enabled =
    process.env.RATE_LIMIT_ENABLED === "true" ||
    (process.env.RATE_LIMIT_ENABLED !== "false" &&
      process.env.NODE_ENV !== "test" &&
      limit > 0);
  return { limit, teamLimit, windowSeconds, enabled };
}

function computeRetryAfterSeconds(
  windowStart: Date,
  windowSeconds: number,
  now: Date,
): number {
  const elapsed = (now.getTime() - windowStart.getTime()) / 1000;
  const remaining = windowSeconds - (elapsed % windowSeconds);
  return Math.max(1, Math.ceil(remaining));
}

function evaluateWindow(
  row: { windowStart: Date; count: number; prevCount: number } | undefined,
  windowStart: Date,
  windowMs: number,
  windowSeconds: number,
  limit: number,
  now: Date,
) {
  let currentWindowStart = row?.windowStart ?? windowStart;
  let count = row?.count ?? 0;
  let prevCount = row?.prevCount ?? 0;

  if (currentWindowStart.getTime() === windowStart.getTime()) {
    // same window
  } else if (windowStart.getTime() - currentWindowStart.getTime() === windowMs) {
    prevCount = count;
    count = 0;
    currentWindowStart = windowStart;
  } else if (currentWindowStart.getTime() < windowStart.getTime()) {
    prevCount = 0;
    count = 0;
    currentWindowStart = windowStart;
  }

  const elapsedMs = now.getTime() - currentWindowStart.getTime();
  const overlap = Math.max(0, Math.min(1, (windowMs - elapsedMs) / windowMs));
  const effective = count + prevCount * overlap;
  const retryAfter = computeRetryAfterSeconds(currentWindowStart, windowSeconds, now);

  return {
    allowed: effective < limit,
    currentWindowStart,
    nextCount: count + 1,
    prevCount,
    remainingAfterIncrement: Math.max(0, Math.floor(limit - (count + 1 + prevCount * overlap))),
    retryAfter,
  };
}

async function checkBothSlidingWindows(
  db: Database,
  apiKeyId: string,
  teamId: string | null,
  apiKeyLimit: number,
  teamLimit: number,
  windowSeconds: number,
  now: Date,
) {
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);

  return db.transaction(async (tx) => {
    // Lock team first, then api_key (consistent lock order prevents deadlocks).
    let teamRow: { windowStart: Date; count: number; prevCount: number } | undefined;
    if (teamId) {
      await tx.execute(
        sql`insert into team_rate_limits (team_id, window_start, count, prev_count, updated_at)
            values (${teamId}::uuid, ${windowStart.toISOString()}::timestamptz, 0, 0, now())
            on conflict (team_id) do nothing`,
      );
      const [foundTeam] = await tx
        .select()
        .from(teamRateLimits)
        .where(eq(teamRateLimits.teamId, teamId))
        .for("update")
        .limit(1);
      teamRow = foundTeam;
    }

    await tx.execute(
      sql`insert into api_key_rate_limits (api_key_id, window_start, count, prev_count, updated_at)
          values (${apiKeyId}::uuid, ${windowStart.toISOString()}::timestamptz, 0, 0, now())
          on conflict (api_key_id) do nothing`,
    );
    const [keyRow] = await tx
      .select()
      .from(apiKeyRateLimits)
      .where(eq(apiKeyRateLimits.apiKeyId, apiKeyId))
      .for("update")
      .limit(1);

    const keyEval = evaluateWindow(
      keyRow,
      windowStart,
      windowMs,
      windowSeconds,
      apiKeyLimit,
      now,
    );
    const teamEval = teamId
      ? evaluateWindow(teamRow, windowStart, windowMs, windowSeconds, teamLimit, now)
      : null;

    // Only increment counters when BOTH scopes allow the request.
    if (!keyEval.allowed) {
      return {
        blockedBy: "api_key" as const,
        keyRemaining: 0,
        teamRemaining: teamEval ? Math.max(0, teamEval.remainingAfterIncrement + 1) : null,
        retryAfter: keyEval.retryAfter,
      };
    }
    if (teamEval && !teamEval.allowed) {
      return {
        blockedBy: "team" as const,
        keyRemaining: Math.max(0, keyEval.remainingAfterIncrement + 1),
        teamRemaining: 0,
        retryAfter: teamEval.retryAfter,
      };
    }

    await tx
      .update(apiKeyRateLimits)
      .set({
        windowStart: keyEval.currentWindowStart,
        count: keyEval.nextCount,
        prevCount: keyEval.prevCount,
        updatedAt: now,
      })
      .where(eq(apiKeyRateLimits.apiKeyId, apiKeyId));

    if (teamId && teamEval) {
      await tx
        .update(teamRateLimits)
        .set({
          windowStart: teamEval.currentWindowStart,
          count: teamEval.nextCount,
          prevCount: teamEval.prevCount,
          updatedAt: now,
        })
        .where(eq(teamRateLimits.teamId, teamId));
    }

    return {
      blockedBy: null,
      keyRemaining: keyEval.remainingAfterIncrement,
      teamRemaining: teamEval ? teamEval.remainingAfterIncrement : null,
      retryAfter: keyEval.retryAfter,
    };
  });
}

export function createRateLimitMiddleware(
  db: Database,
  config = getRateLimitConfig(),
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (!config.enabled) {
      await next();
      return;
    }

    const apiKey = c.get("apiKey");
    if (!apiKey) {
      await next();
      return;
    }

    const team = c.get("team");
    const result = await checkBothSlidingWindows(
      db,
      apiKey.id,
      team?.id ?? null,
      config.limit,
      config.teamLimit,
      config.windowSeconds,
      new Date(),
    );

    c.header("X-RateLimit-Limit", String(config.limit));
    c.header("X-RateLimit-Remaining", String(result.keyRemaining));
    c.header("X-RateLimit-Window", String(config.windowSeconds));

    if (team && result.teamRemaining !== null) {
      c.header("X-RateLimit-Team-Limit", String(config.teamLimit));
      c.header("X-RateLimit-Team-Remaining", String(result.teamRemaining));
    }

    if (result.blockedBy === "api_key") {
      c.header("Retry-After", String(result.retryAfter));
      return jsonError(
        c,
        429,
        "rate_limit_exceeded",
        `Rate limit exceeded. Try again in ${result.retryAfter} seconds.`,
      );
    }

    if (result.blockedBy === "team") {
      c.header("Retry-After", String(result.retryAfter));
      return jsonError(
        c,
        429,
        "rate_limit_exceeded",
        `Workspace rate limit exceeded. Try again in ${result.retryAfter} seconds.`,
      );
    }

    await next();
  };
}
