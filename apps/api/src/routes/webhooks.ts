import type { Database } from "@dispatchr/db";
import {
  createWebhookEndpoint,
  deleteWebhookEndpoint,
  getWebhookEndpoint,
  listWebhookDeliveries,
  listWebhookEndpoints,
  rotateWebhookSecret,
  updateWebhookEndpoint,
  WebhookServiceError,
} from "@dispatchr/webhooks";
import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type PgBoss from "pg-boss";
import { z } from "zod";
import { jsonError } from "../lib/errors.js";
import type { AppEnv } from "../types.js";

const uuidSchema = z.string().uuid();

function handleServiceError(
  c: Parameters<typeof jsonError>[0],
  err: unknown,
) {
  if (err instanceof WebhookServiceError) {
    return jsonError(
      c,
      err.statusCode as ContentfulStatusCode,
      err.statusCode >= 500 ? "application_error" : "validation_error",
      err.message,
    );
  }
  throw err;
}

export function createWebhooksRouter(db: Database, _boss: PgBoss) {
  const router = new Hono<AppEnv>();

  router.post("/", async (c) => {
    try {
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return jsonError(
          c,
          400,
          "validation_error",
          "Request body must be valid JSON.",
        );
      }

      const { endpoint, secret } = await createWebhookEndpoint(db, c.get("team").id, body);
      return c.json({ object: "webhook_endpoint", ...endpoint, secret });
    } catch (err) {
      return handleServiceError(c, err);
    }
  });

  router.get("/", async (c) => {
    try {
      const endpoints = await listWebhookEndpoints(db, c.get("team").id);
      return c.json({ object: "list", data: endpoints });
    } catch (err) {
      return handleServiceError(c, err);
    }
  });

  router.get("/:id/deliveries", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Webhook endpoint not found.");
    }

    try {
      await getWebhookEndpoint(db, c.get("team").id, id);
      const deliveries = await listWebhookDeliveries(db, c.get("team").id, 100);
      return c.json({
        object: "list",
        data: deliveries.filter((delivery) => delivery.endpoint_id === id),
      });
    } catch (err) {
      return handleServiceError(c, err);
    }
  });

  router.get("/:id", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Webhook endpoint not found.");
    }

    try {
      const endpoint = await getWebhookEndpoint(db, c.get("team").id, id);
      return c.json({ object: "webhook_endpoint", ...endpoint });
    } catch (err) {
      return handleServiceError(c, err);
    }
  });

  router.patch("/:id", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Webhook endpoint not found.");
    }

    try {
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return jsonError(
          c,
          400,
          "validation_error",
          "Request body must be valid JSON.",
        );
      }

      const endpoint = await updateWebhookEndpoint(
        db,
        c.get("team").id,
        id,
        body,
      );
      return c.json({ object: "webhook_endpoint", ...endpoint });
    } catch (err) {
      return handleServiceError(c, err);
    }
  });

  router.delete("/:id", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Webhook endpoint not found.");
    }

    try {
      await deleteWebhookEndpoint(db, c.get("team").id, id);
      return c.json({ id, object: "webhook_endpoint", deleted: true });
    } catch (err) {
      return handleServiceError(c, err);
    }
  });

  router.post("/:id/rotate-secret", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Webhook endpoint not found.");
    }

    try {
      const { endpoint, secret } = await rotateWebhookSecret(
        db,
        c.get("team").id,
        id,
      );
      return c.json({ object: "webhook_endpoint", ...endpoint, secret });
    } catch (err) {
      return handleServiceError(c, err);
    }
  });

  return router;
}
