import { type Database, sql } from "@dispatchr/db";
import { createEmailProvider, type EmailProvider } from "@dispatchr/providers";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type PgBoss from "pg-boss";
import { ApiError, jsonError } from "./lib/errors.js";
import {
  createAuthMiddleware,
  requireFullPermission,
} from "./middleware/auth.js";
import { createRateLimitMiddleware } from "./middleware/rate-limit.js";
import { createApiKeysRouter } from "./routes/api-keys.js";
import { createDomainsRouter } from "./routes/domains.js";
import { createEmailsRouter } from "./routes/emails.js";
import { createSuppressionsRouter } from "./routes/suppressions.js";
import { createTrackingRouter } from "./routes/tracking.js";
import { createWebhooksRouter } from "./routes/webhooks.js";
import type { AppEnv } from "./types.js";

const MAX_REQUEST_BODY_BYTES = 45 * 1024 * 1024; // 45 MB ceiling

export function createApp(
  db: Database,
  boss: PgBoss,
  provider: EmailProvider = createEmailProvider(),
) {
  const app = new Hono<AppEnv>();

  app.onError((err, c) => {
    if (err instanceof ApiError) {
      return jsonError(c, err.statusCode, err.errorName, err.message);
    }

    console.error("[api] Unhandled error:", err);
    return jsonError(
      c,
      500,
      "application_error",
      "An unexpected internal error occurred.",
    );
  });

  app.notFound((c) => {
    return jsonError(c, 404, "not_found", "Route not found.");
  });

  app.get("/health", async (c) => {
    try {
      await db.execute(sql`SELECT 1`);
      return c.json({ status: "ok", service: "api" });
    } catch (err) {
      console.error("[api] healthcheck failed:", err);
      return c.json({ status: "error", service: "api" }, 503);
    }
  });

  // Public tracking endpoints (no auth, no rate limit).
  app.route("/t", createTrackingRouter(db));

  app.get("/", (c) => {
    return c.json({
      name: "dispatchr",
      version: "0.1.0",
      docs: "/health",
    });
  });

  app.use(
    "/emails/*",
    bodyLimit({
      maxSize: MAX_REQUEST_BODY_BYTES,
      onError: (c) =>
        jsonError(
          c,
          413 as never,
          "validation_error",
          "Request payload exceeds maximum allowed size.",
        ),
    }),
  );
  app.use(
    "/emails",
    bodyLimit({
      maxSize: MAX_REQUEST_BODY_BYTES,
      onError: (c) =>
        jsonError(
          c,
          413 as never,
          "validation_error",
          "Request payload exceeds maximum allowed size.",
        ),
    }),
  );

  const auth = createAuthMiddleware(db);
  const rateLimit = createRateLimitMiddleware(db);

  app.use("/emails", auth, rateLimit);
  app.use("/emails/*", auth, rateLimit);

  app.use("/api-keys", auth, requireFullPermission, rateLimit);
  app.use("/api-keys/*", auth, requireFullPermission, rateLimit);

  app.use("/suppressions", auth, requireFullPermission, rateLimit);
  app.use("/suppressions/*", auth, requireFullPermission, rateLimit);

  app.use("/domains", auth, requireFullPermission, rateLimit);
  app.use("/domains/*", auth, requireFullPermission, rateLimit);

  app.use("/webhooks", auth, requireFullPermission, rateLimit);
  app.use("/webhooks/*", auth, requireFullPermission, rateLimit);

  app.route("/emails", createEmailsRouter(db, boss));
  app.route("/api-keys", createApiKeysRouter(db));
  app.route("/suppressions", createSuppressionsRouter(db));
  app.route("/domains", createDomainsRouter(db, provider));
  app.route("/webhooks", createWebhooksRouter(db, boss));

  return app;
}
