import { apiKeyRateLimits, type Database, eq, sql } from "@dispatchr/db";
import type { MiddlewareHandler } from "hono";
import { jsonError } from "../lib/errors.js";
import type { AppEnv } from "../types.js";

export interface RateLimitConfig {
  limit: number;
  windowSeconds: number;
  enabled: boolean;
}

export function getRateLimitConfig(): RateLimitConfig {
  const limit = Math.max(1, Number(process.env.RATE_LIMIT_PER_API_KEY ?? 100) || 100);
  const windowSeconds = Math.max(
    1,
    Number(process.env.RATE_LIMIT_WINDOW_SECONDS ?? 60) || 60,
  );
  const enabled =
    process.env.RATE_LIMIT_ENABLED === "true" ||
    (process.env.RATE_LIMIT_ENABLED !== "false" &&
      process.env.NODE_ENV !== "test" &&
      limit > 0);
  return { limit, windowSeconds, enabled };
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
    const windowMs = config.windowSeconds * 1000;
    const windowStart = new Date(Math.floor(now.getTime() / windowMs) * windowMs);

    const result = await db.transaction(async (tx) => {
      await tx.execute(
        sql`insert into api_key_rate_limits (api_key_id, window_start, count, prev_count, updated_at)
            values (${apiKey.id}::uuid, ${windowStart.toISOString()}::timestamptz, 0, 0, now())
            on conflict (api_key_id) do nothing`,
      );

      const [row] = await tx
        .select()
        .from(apiKeyRateLimits)
        .where(eq(apiKeyRateLimits.apiKeyId, apiKey.id))
        .for("update")
        .limit(1);

      if (!row) {
        return { allowed: true, remaining: config.limit - 1, retryAfter: config.windowSeconds };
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

      if (effective >= config.limit) {
        return {
          allowed: false as const,
          remaining: 0,
          retryAfter: computeRetryAfterSeconds(currentWindowStart, config.windowSeconds, now),
        };
      }

      count += 1;
      await tx
        .update(apiKeyRateLimits)
        .set({
          windowStart: currentWindowStart,
          count,
          prevCount,
          updatedAt: now,
        })
        .where(eq(apiKeyRateLimits.apiKeyId, apiKey.id));

      const remaining = Math.max(0, Math.floor(config.limit - (count + prevCount * overlap)));
      return {
        allowed: true as const,
        remaining,
        retryAfter: computeRetryAfterSeconds(currentWindowStart, config.windowSeconds, now),
      };
    });

    c.header("X-RateLimit-Limit", String(config.limit));
    c.header("X-RateLimit-Remaining", String(result.remaining));
    c.header("X-RateLimit-Window", String(config.windowSeconds));

    if (!result.allowed) {
      c.header("Retry-After", String(result.retryAfter));
      return jsonError(
        c,
        429,
        "rate_limit_exceeded",
        `Rate limit exceeded. Try again in ${result.retryAfter} seconds.`,
      );
    }

    await next();
  };
}
