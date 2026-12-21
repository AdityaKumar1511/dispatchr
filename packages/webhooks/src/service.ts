import crypto from "node:crypto";
import {
  and,
  type Database,
  desc,
  type Email,
  type EmailEvent,
  eq,
  webhookDeliveries,
  webhookEndpoints,
} from "@dispatchr/db";
import type PgBoss from "pg-boss";
import {
  EMAIL_EVENT_TO_WEBHOOK_EVENT,
  WEBHOOK_DELIVERY_QUEUE,
  WEBHOOK_MAX_ATTEMPTS,
  WEBHOOK_MAX_RESPONSE_BYTES,
  WEBHOOK_RETRY_DELAYS_SECONDS,
  WEBHOOK_SECRET_PREFIX,
  type WebhookEventType,
} from "./constants.js";
import { buildWebhookPayload } from "./payload.js";
import { canonicalizeJson } from "./signing.js";
import {
  createWebhookEndpointSchema,
  updateWebhookEndpointSchema,
} from "./schemas.js";
import { assertSafeWebhookUrl, WebhookSsrfError } from "./ssrf.js";

export class WebhookServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "WebhookServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export type WebhookEmail = Pick<
  Email,
  | "id"
  | "from"
  | "to"
  | "cc"
  | "bcc"
  | "replyTo"
  | "subject"
  | "status"
  | "providerId"
  | "lastError"
>;

export type WebhookEmailEvent = Pick<
  EmailEvent,
  "id" | "type" | "recipient" | "payload" | "createdAt"
>;

export interface WebhookJobData {
  deliveryId: string;
  attempt: number;
}

export function generateWebhookSecret(): string {
  return `${WEBHOOK_SECRET_PREFIX}${crypto.randomBytes(32).toString("base64url")}`;
}

export function formatWebhookEndpoint(
  row: typeof webhookEndpoints.$inferSelect,
) {
  return {
    id: row.id,
    url: row.url,
    events: row.events,
    active: row.active,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export function formatWebhookDelivery(
  row: typeof webhookDeliveries.$inferSelect,
  endpointUrl?: string | null,
) {
  return {
    id: row.id,
    endpoint_id: row.endpointId,
    endpoint_url: endpointUrl ?? null,
    email_event_id: row.emailEventId,
    event_type: row.eventType,
    status: row.status,
    attempts: row.attempts,
    response_code: row.responseCode,
    response_body: row.responseBody,
    last_error: row.lastError,
    next_retry_at: row.nextRetryAt ? row.nextRetryAt.toISOString() : null,
    delivered_at: row.deliveredAt ? row.deliveredAt.toISOString() : null,
    created_at: row.createdAt.toISOString(),
  };
}

function normalizeError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function validateConfiguredUrl(url: string): Promise<void> {
  try {
    await assertSafeWebhookUrl(url, {
      allowPrivate: process.env.ALLOW_PRIVATE_WEBHOOKS === "true",
    });
  } catch (err) {
    if (err instanceof WebhookSsrfError) {
      throw new WebhookServiceError(err.statusCode, err.code, err.message);
    }
    throw err;
  }
}

async function enqueueDeliveryJob(
  boss: PgBoss,
  deliveryId: string,
  attempt: number,
  startAfterSeconds?: number,
): Promise<void> {
  const payload: WebhookJobData = { deliveryId, attempt };
  if (startAfterSeconds !== undefined) {
    await boss.send(WEBHOOK_DELIVERY_QUEUE, payload, {
      startAfter: startAfterSeconds,
      retryLimit: 0,
    });
    return;
  }
  await boss.send(WEBHOOK_DELIVERY_QUEUE, payload, { retryLimit: 0 });
}

async function markDeliveryEnqueueFailure(
  db: Database,
  deliveryId: string,
  err: unknown,
): Promise<void> {
  await db
    .update(webhookDeliveries)
    .set({
      status: "failed",
      lastError: `Failed to enqueue: ${normalizeError(err)}`,
      nextRetryAt: null,
    })
    .where(eq(webhookDeliveries.id, deliveryId));
}

export async function createWebhookEndpoint(
  db: Database,
  teamId: string,
  input: unknown,
) {
  const parsed = createWebhookEndpointSchema.safeParse(input);
  if (!parsed.success) {
    throw new WebhookServiceError(
      422,
      "validation_error",
      parsed.error.issues[0]?.message ?? "Invalid webhook endpoint payload.",
    );
  }

  await validateConfiguredUrl(parsed.data.url);

  const secret = generateWebhookSecret();
  const [created] = await db
    .insert(webhookEndpoints)
    .values({
      teamId,
      url: parsed.data.url,
      events: parsed.data.events,
      secret,
      active: parsed.data.active,
    })
    .returning();

  if (!created) {
    throw new WebhookServiceError(
      500,
      "application_error",
      "Failed to create webhook endpoint.",
    );
  }

  return { endpoint: formatWebhookEndpoint(created), secret };
}

export async function listWebhookEndpoints(db: Database, teamId: string) {
  const rows = await db
    .select()
    .from(webhookEndpoints)
    .where(eq(webhookEndpoints.teamId, teamId))
    .orderBy(desc(webhookEndpoints.createdAt));

  return rows.map(formatWebhookEndpoint);
}

export async function getWebhookEndpoint(
  db: Database,
  teamId: string,
  id: string,
) {
  const [row] = await db
    .select()
    .from(webhookEndpoints)
    .where(
      and(eq(webhookEndpoints.id, id), eq(webhookEndpoints.teamId, teamId)),
    )
    .limit(1);

  if (!row) {
    throw new WebhookServiceError(404, "not_found", "Webhook endpoint not found.");
  }

  return formatWebhookEndpoint(row);
}

export async function updateWebhookEndpoint(
  db: Database,
  teamId: string,
  id: string,
  input: unknown,
) {
  const existing = await getWebhookEndpoint(db, teamId, id);
  void existing;

  const parsed = updateWebhookEndpointSchema.safeParse(input);
  if (!parsed.success) {
    throw new WebhookServiceError(
      422,
      "validation_error",
      parsed.error.issues[0]?.message ?? "Invalid webhook endpoint payload.",
    );
  }

  if (parsed.data.url !== undefined) {
    await validateConfiguredUrl(parsed.data.url);
  }

  const [updated] = await db
    .update(webhookEndpoints)
    .set({
      ...(parsed.data.url !== undefined ? { url: parsed.data.url } : {}),
      ...(parsed.data.events !== undefined ? { events: parsed.data.events } : {}),
      ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
      updatedAt: new Date(),
    })
    .where(
      and(eq(webhookEndpoints.id, id), eq(webhookEndpoints.teamId, teamId)),
    )
    .returning();

  if (!updated) {
    throw new WebhookServiceError(404, "not_found", "Webhook endpoint not found.");
  }

  return formatWebhookEndpoint(updated);
}

export async function deleteWebhookEndpoint(
  db: Database,
  teamId: string,
  id: string,
): Promise<void> {
  const deleted = await db
    .delete(webhookEndpoints)
    .where(
      and(eq(webhookEndpoints.id, id), eq(webhookEndpoints.teamId, teamId)),
    )
    .returning({ id: webhookEndpoints.id });

  if (!deleted.length) {
    throw new WebhookServiceError(404, "not_found", "Webhook endpoint not found.");
  }
}

export async function rotateWebhookSecret(
  db: Database,
  teamId: string,
  id: string,
) {
  const secret = generateWebhookSecret();
  const [updated] = await db
    .update(webhookEndpoints)
    .set({ secret, updatedAt: new Date() })
    .where(
      and(eq(webhookEndpoints.id, id), eq(webhookEndpoints.teamId, teamId)),
    )
    .returning();

  if (!updated) {
    throw new WebhookServiceError(404, "not_found", "Webhook endpoint not found.");
  }

  return { endpoint: formatWebhookEndpoint(updated), secret };
}

export async function listWebhookDeliveries(
  db: Database,
  teamId: string,
  limit = 100,
) {
  const rows = await db
    .select({
      delivery: webhookDeliveries,
      endpointUrl: webhookEndpoints.url,
    })
    .from(webhookDeliveries)
    .innerJoin(
      webhookEndpoints,
      eq(webhookDeliveries.endpointId, webhookEndpoints.id),
    )
    .where(eq(webhookEndpoints.teamId, teamId))
    .orderBy(desc(webhookDeliveries.createdAt))
    .limit(limit);

  return rows.map((row) =>
    formatWebhookDelivery(row.delivery, row.endpointUrl),
  );
}

export async function enqueueWebhookDeliveries(
  db: Database,
  boss: PgBoss,
  teamId: string,
  email: WebhookEmail,
  emailEvent: WebhookEmailEvent,
): Promise<Array<ReturnType<typeof formatWebhookDelivery>>> {
  const eventType: WebhookEventType | undefined =
    EMAIL_EVENT_TO_WEBHOOK_EVENT[emailEvent.type];
  if (!eventType) {
    return [];
  }

  const endpoints = await db
    .select()
    .from(webhookEndpoints)
    .where(
      and(
        eq(webhookEndpoints.teamId, teamId),
        eq(webhookEndpoints.active, true),
      ),
    );

  const matching = endpoints.filter(
    (endpoint) => endpoint.active && endpoint.events.includes(eventType),
  );
  if (!matching.length) {
    return [];
  }

  const payload = canonicalizeJson(
    buildWebhookPayload(email, emailEvent, eventType),
  ) as Record<string, unknown>;

  const deliveries: Array<ReturnType<typeof formatWebhookDelivery>> = [];

  for (const endpoint of matching) {
    const [created] = await db
      .insert(webhookDeliveries)
      .values({
        endpointId: endpoint.id,
        emailEventId: emailEvent.id,
        eventType,
        payload,
        status: "pending",
        attempts: 0,
      })
      .returning();

    if (!created) {
      continue;
    }

    try {
      await enqueueDeliveryJob(boss, created.id, 1);
    } catch (err) {
      await markDeliveryEnqueueFailure(db, created.id, err);
      continue;
    }

    deliveries.push(formatWebhookDelivery(created, endpoint.url));
  }

  return deliveries;
}

export async function resendWebhookDelivery(
  db: Database,
  boss: PgBoss,
  teamId: string,
  deliveryId: string,
) {
  const [row] = await db
    .select({
      delivery: webhookDeliveries,
      endpointId: webhookEndpoints.id,
      endpointUrl: webhookEndpoints.url,
    })
    .from(webhookDeliveries)
    .innerJoin(
      webhookEndpoints,
      eq(webhookDeliveries.endpointId, webhookEndpoints.id),
    )
    .where(
      and(
        eq(webhookDeliveries.id, deliveryId),
        eq(webhookEndpoints.teamId, teamId),
      ),
    )
    .limit(1);

  if (!row) {
    throw new WebhookServiceError(404, "not_found", "Webhook delivery not found.");
  }

  const [created] = await db
    .insert(webhookDeliveries)
    .values({
      endpointId: row.endpointId,
      emailEventId: row.delivery.emailEventId,
      eventType: row.delivery.eventType,
      payload: row.delivery.payload,
      status: "pending",
      attempts: 0,
    })
    .returning();

  if (!created) {
    throw new WebhookServiceError(
      500,
      "application_error",
      "Failed to resend webhook delivery.",
    );
  }

  try {
    await enqueueDeliveryJob(boss, created.id, 1);
  } catch (err) {
    await markDeliveryEnqueueFailure(db, created.id, err);
  }

  return formatWebhookDelivery(created, row.endpointUrl);
}

function trimResponseBody(body: string): string {
  return body.length > WEBHOOK_MAX_RESPONSE_BYTES
    ? body.slice(0, WEBHOOK_MAX_RESPONSE_BYTES)
    : body;
}

export async function recordDeliverySuccess(
  db: Database,
  deliveryId: string,
  attempts: number,
  responseCode: number,
  responseBody: string,
): Promise<void> {
  await db
    .update(webhookDeliveries)
    .set({
      status: "delivered",
      attempts,
      responseCode,
      responseBody: trimResponseBody(responseBody),
      lastError: null,
      nextRetryAt: null,
      deliveredAt: new Date(),
    })
    .where(eq(webhookDeliveries.id, deliveryId));
}

export async function recordDeliveryFailure(
  db: Database,
  boss: PgBoss,
  deliveryId: string,
  attempt: number,
  responseCode: number | null,
  responseBody: string,
  errorMessage: string | null,
): Promise<"retrying" | "failed"> {
  const canRetry = attempt < WEBHOOK_MAX_ATTEMPTS;
  const delaySeconds = canRetry
    ? (WEBHOOK_RETRY_DELAYS_SECONDS[attempt - 1] ??
      WEBHOOK_RETRY_DELAYS_SECONDS[WEBHOOK_RETRY_DELAYS_SECONDS.length - 1] ??
      3600)
    : null;

  const nextRetryAt =
    delaySeconds === null
      ? null
      : new Date(Date.now() + delaySeconds * 1000);

  await db
    .update(webhookDeliveries)
    .set({
      status: canRetry ? "retrying" : "failed",
      attempts: attempt,
      responseCode,
      responseBody: trimResponseBody(responseBody),
      lastError: errorMessage,
      nextRetryAt,
    })
    .where(eq(webhookDeliveries.id, deliveryId));

  if (!canRetry || delaySeconds === null) {
    return "failed";
  }

  try {
    await enqueueDeliveryJob(boss, deliveryId, attempt + 1, delaySeconds);
    return "retrying";
  } catch (err) {
    await db
      .update(webhookDeliveries)
      .set({
        status: "failed",
        lastError: `Failed to enqueue retry: ${normalizeError(err)}`,
        nextRetryAt: null,
      })
      .where(eq(webhookDeliveries.id, deliveryId));
    return "failed";
  }
}
