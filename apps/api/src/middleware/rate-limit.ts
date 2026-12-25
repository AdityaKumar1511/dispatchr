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

async function checkSlidingWindow(
  db: Database,
  scope: "api_key" | "team",
  id: string,
  limit: number,
  windowSeconds: number,
  now: Date,
) {
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);

  return db.transaction(async (tx) => {
    if (scope === "api_key") {
      await tx.execute(
        sql`insert into api_key_rate_limits (api_key_id, window_start, count, prev_count, updated_at)
            values (${id}::uuid, ${windowStart.toISOString()}::timestamptz, 0, 0, now())
            on conflict (api_key_id) do nothing`,
      );
    } else {
      await tx.execute(
        sql`insert into team_rate_limits (team_id, window_start, count, prev_count, updated_at)
            values (${id}::uuid, ${windowStart.toISOString()}::timestamptz, 0, 0, now())
            on conflict (team_id) do nothing`,
      );
    }

    const [row] =
      scope === "api_key"
        ? await tx
            .select()
            .from(apiKeyRateLimits)
            .where(eq(apiKeyRateLimits.apiKeyId, id))
            .for("update")
            .limit(1)
        : await tx
            .select()
            .from(teamRateLimits)
            .where(eq(teamRateLimits.teamId, id))
            .for("update")
            .limit(1);

    if (!row) {
      return { allowed: true as const, remaining: limit - 1, retryAfter: windowSeconds };
    }

    let currentWindowStart = row.windowStart;
    let count = row.count;
    let prevCount = row.prevCount;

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

    if (effective >= limit) {
      return {
        allowed: false as const,
        remaining: 0,
        retryAfter: computeRetryAfterSeconds(currentWindowStart, windowSeconds, now),
      };
    }

    count += 1;
    if (scope === "api_key") {
      await tx
        .update(apiKeyRateLimits)
        .set({ windowStart: currentWindowStart, count, prevCount, updatedAt: now })
        .where(eq(apiKeyRateLimits.apiKeyId, id));
    } else {
      await tx
        .update(teamRateLimits)
        .set({ windowStart: currentWindowStart, count, prevCount, updatedAt: now })
        .where(eq(teamRateLimits.teamId, id));
    }

    const remaining = Math.max(0, Math.floor(limit - (count + prevCount * overlap)));
    return {
      allowed: true as const,
      remaining,
      retryAfter: computeRetryAfterSeconds(currentWindowStart, windowSeconds, now),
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

    const now = new Date();
    const keyResult = await checkSlidingWindow(
      db,
      "api_key",
      apiKey.id,
      config.limit,
      config.windowSeconds,
      now,
    );

    c.header("X-RateLimit-Limit", String(config.limit));
    c.header("X-RateLimit-Remaining", String(keyResult.remaining));
    c.header("X-RateLimit-Window", String(config.windowSeconds));

    if (!keyResult.allowed) {
      c.header("Retry-After", String(keyResult.retryAfter));
      return jsonError(
        c,
        429,
        "rate_limit_exceeded",
        `Rate limit exceeded. Try again in ${keyResult.retryAfter} seconds.`,
      );
    }

    const team = c.get("team");
    if (team) {
      const teamResult = await checkSlidingWindow(
        db,
        "team",
        team.id,
        config.teamLimit,
        config.windowSeconds,
        now,
      );

      c.header("X-RateLimit-Team-Limit", String(config.teamLimit));
      c.header("X-RateLimit-Team-Remaining", String(teamResult.remaining));

      if (!teamResult.allowed) {
        c.header("Retry-After", String(teamResult.retryAfter));
        return jsonError(
          c,
          429,
          "rate_limit_exceeded",
          `Workspace rate limit exceeded. Try again in ${teamResult.retryAfter} seconds.`,
        );
      }
    }

    await next();
  };
}
