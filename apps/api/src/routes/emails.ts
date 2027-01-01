import crypto from "node:crypto";
import {
  and,
  asc,
  type Database,
  desc,
  domains,
  emailEvents,
  emails,
  eq,
  gt,
  idempotencyKeys,
  lte,
  sql,
} from "@dispatchr/db";
import { buildMessageId } from "@dispatchr/providers";
import { enqueueWebhookDeliveries } from "@dispatchr/webhooks";
import { Hono } from "hono";
import type PgBoss from "pg-boss";
import { z } from "zod";
import {
  listEmailsQuerySchema,
  parseMailbox,
  sendEmailSchema,
} from "../lib/email-schema.js";
import { ApiError, jsonError } from "../lib/errors.js";
import { requireFullPermission } from "../middleware/auth.js";
import type { AppEnv } from "../types.js";

export const SEND_EMAIL_QUEUE = "send-email";
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;
const uuidSchema = z.string().uuid();

export function computeIdempotencyExpiresAt(
  scheduledAt: Date | null,
  now: Date = new Date(),
): Date {
  const baseMs = now.getTime() + IDEMPOTENCY_TTL_MS;
  if (!scheduledAt) {
    return new Date(baseMs);
  }
  return new Date(Math.max(baseMs, scheduledAt.getTime() + IDEMPOTENCY_TTL_MS));
}

class IdempotencyReplayError extends Error {
  public readonly replay: { status: number; body: Record<string, unknown> };

  constructor(replay: { status: number; body: Record<string, unknown> }) {
    super("Idempotency request replayed.");
    this.name = "IdempotencyReplayError";
    this.replay = replay;
  }
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = canonicalize((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

function hashRequestPayload(payload: unknown): string {
  const canonical = JSON.stringify(canonicalize(payload));
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

function toIso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

function formatEmailSummary(
  row: typeof emails.$inferSelect,
  lastEvent?: string,
) {
  return {
    id: row.id,
    from: row.from,
    to: row.to,
    cc: row.cc,
    bcc: row.bcc,
    reply_to: row.replyTo,
    subject: row.subject,
    status: row.status,
    last_event: lastEvent ?? row.status,
    provider_id: row.providerId,
    message_id: row.messageId,
    last_error: row.lastError,
    scheduled_at: toIso(row.scheduledAt),
    created_at: row.createdAt.toISOString(),
  };
}

export function createEmailsRouter(db: Database, boss: PgBoss) {
  const router = new Hono<AppEnv>();

  router.post("/", async (c) => {
    const team = c.get("team");
    const apiKey = c.get("apiKey");

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return jsonError(
        c,
        400,
        "validation_error",
        "Request body must be valid JSON.",
      );
    }

    const parsed = sendEmailSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const fieldPath = firstIssue?.path.length
        ? `${firstIssue.path.join(".")}: `
        : "";
      return jsonError(
        c,
        422,
        "validation_error",
        `${fieldPath}${firstIssue?.message ?? "Invalid request payload."}`,
      );
    }

    const input = parsed.data;
    const fromMailbox = parseMailbox(input.from);
    if (!fromMailbox) {
      return jsonError(
        c,
        422,
        "invalid_from_address",
        "Invalid `from` email address.",
      );
    }

    const [domain] = await db
      .select()
      .from(domains)
      .where(
        and(eq(domains.teamId, team.id), eq(domains.name, fromMailbox.domain)),
      )
      .limit(1);

    if (!domain) {
      return jsonError(
        c,
        403,
        "validation_error",
        `The ${fromMailbox.domain} domain is not registered for your team.`,
      );
    }

    if (
      process.env.ALLOW_UNVERIFIED_DOMAINS !== "true" &&
      domain.status !== "verified"
    ) {
      return jsonError(
        c,
        403,
        "validation_error",
        `The ${fromMailbox.domain} domain is not verified.`,
      );
    }

    if (apiKey.domainId && domain.id !== apiKey.domainId) {
      return jsonError(
        c,
        403,
        "restricted_api_key",
        "This API key is restricted to a different sending domain.",
      );
    }

    const idempotencyKey = c.req.header("Idempotency-Key")?.trim();
    if (idempotencyKey !== undefined) {
      if (idempotencyKey.length === 0 || idempotencyKey.length > 256) {
        return jsonError(
          c,
          400,
          "invalid_idempotency_key",
          "Idempotency-Key header must be between 1 and 256 characters.",
        );
      }
    }

    const requestHash = idempotencyKey ? hashRequestPayload(input) : null;

    if (idempotencyKey && requestHash) {
      const [existing] = await db
        .select()
        .from(idempotencyKeys)
        .where(
          and(
            eq(idempotencyKeys.teamId, team.id),
            eq(idempotencyKeys.key, idempotencyKey),
            gt(idempotencyKeys.expiresAt, new Date()),
          ),
        )
        .limit(1);

      if (existing) {
        if (existing.requestHash !== requestHash) {
          return jsonError(
            c,
            409,
            "invalid_idempotency_key",
            "Idempotency-Key was already used with a different request payload.",
          );
        }
        return c.json(existing.responseBody, existing.responseStatus as 200 | 201);
      }

      await db
        .delete(idempotencyKeys)
        .where(
          and(
            eq(idempotencyKeys.teamId, team.id),
            eq(idempotencyKeys.key, idempotencyKey),
            lte(idempotencyKeys.expiresAt, new Date()),
          ),
        );
    }

    const scheduledAt = input.scheduled_at ? new Date(input.scheduled_at) : null;
    const attachments = input.attachments?.map((att) => ({
      filename: att.filename,
      content: att.content,
      contentType: att.content_type,
    }));

    let createdEmailId: string;
    let enqueuedInTransaction = false;
    try {
      createdEmailId = await db.transaction(async (tx) => {
        let claimedIdempotencyId: string | null = null;

        if (idempotencyKey && requestHash) {
          const expiresAt = computeIdempotencyExpiresAt(scheduledAt);
          const [claimed] = await tx
            .insert(idempotencyKeys)
            .values({
              teamId: team.id,
              key: idempotencyKey,
              requestHash,
              responseStatus: 200,
              responseBody: { id: "" },
              expiresAt,
            })
            .onConflictDoNothing({
              target: [idempotencyKeys.teamId, idempotencyKeys.key],
            })
            .returning({ id: idempotencyKeys.id });

          if (!claimed) {
            const [winner] = await tx
              .select()
              .from(idempotencyKeys)
              .where(
                and(
                  eq(idempotencyKeys.teamId, team.id),
                  eq(idempotencyKeys.key, idempotencyKey),
                ),
              )
              .limit(1);

            if (!winner) {
              throw new ApiError(
                500,
                "application_error",
                "Failed to reserve idempotency key.",
              );
            }
            if (winner.requestHash !== requestHash) {
              throw new ApiError(
                409,
                "invalid_idempotency_key",
                "Idempotency-Key was already used with a different request payload.",
              );
            }
            throw new IdempotencyReplayError({
              status: winner.responseStatus,
              body: winner.responseBody,
            });
          }

          claimedIdempotencyId = claimed.id;
        }

        const newEmailId = crypto.randomUUID();
        const messageId = buildMessageId(fromMailbox.raw, newEmailId);

        const [inserted] = await tx
          .insert(emails)
          .values({
            id: newEmailId,
            teamId: team.id,
            domainId: domain.id,
            from: fromMailbox.raw,
            to: input.to,
            cc: input.cc ?? null,
            bcc: input.bcc ?? null,
            replyTo: input.reply_to ?? null,
            subject: input.subject,
            html: input.html ?? null,
            text: input.text ?? null,
            headers: input.headers ?? null,
            tags: input.tags ?? null,
            attachments: attachments ?? null,
            status: "queued",
            messageId,
            scheduledAt,
          })
          .returning({ id: emails.id });

        if (!inserted) {
          throw new ApiError(500, "application_error", "Failed to persist email record.");
        }

        await tx.insert(emailEvents).values({
          emailId: inserted.id,
          type: "queued",
          recipient: input.to[0] ?? null,
          payload: { scheduled_at: scheduledAt ? scheduledAt.toISOString() : null },
        });

        if (claimedIdempotencyId) {
          await tx
            .update(idempotencyKeys)
            .set({ responseBody: { id: inserted.id } })
            .where(
              and(
                eq(idempotencyKeys.id, claimedIdempotencyId),
                eq(idempotencyKeys.teamId, team.id),
              ),
            );
        }

        // Transactional outbox: when backed by node-postgres, enqueue pg-boss job
        // inside the exact same transaction so email, idempotency key, and job commit atomically.
        const rawClient = (
          tx as unknown as {
            $client?: {
              query?: (text: string, values: unknown[]) => Promise<{ rows: unknown[] }>;
            };
          }
        ).$client;
        if (rawClient && typeof rawClient.query === "function") {
          const bossTxDb: PgBoss.Db = {
            executeSql: (text, values) => rawClient.query!(text, values),
          };
          if (scheduledAt && scheduledAt.getTime() > Date.now()) {
            await boss.send(
              SEND_EMAIL_QUEUE,
              { emailId: inserted.id },
              { startAfter: scheduledAt, retryLimit: 0, db: bossTxDb },
            );
          } else {
            await boss.send(
              SEND_EMAIL_QUEUE,
              { emailId: inserted.id },
              { retryLimit: 0, db: bossTxDb },
            );
          }
          enqueuedInTransaction = true;
        }

        return inserted.id;
      });
    } catch (err) {
      if (err instanceof IdempotencyReplayError) {
        return c.json(err.replay.body, err.replay.status as 200 | 201);
      }
      throw err;
    }

    if (!enqueuedInTransaction) {
      try {
        if (scheduledAt && scheduledAt.getTime() > Date.now()) {
          await boss.send(
            SEND_EMAIL_QUEUE,
            { emailId: createdEmailId },
            { startAfter: scheduledAt, retryLimit: 0 },
          );
        } else {
          await boss.send(SEND_EMAIL_QUEUE, { emailId: createdEmailId }, { retryLimit: 0 });
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        await db.transaction(async (tx) => {
          await tx
            .update(emails)
            .set({ status: "failed", lastError: `Failed to enqueue: ${errorMessage}` })
            .where(eq(emails.id, createdEmailId));
          await tx.insert(emailEvents).values({
            emailId: createdEmailId,
            type: "failed",
            recipient: input.to[0] ?? null,
            payload: { stage: "enqueue", error: errorMessage },
          });
          if (idempotencyKey && requestHash) {
            await tx
              .delete(idempotencyKeys)
              .where(and(eq(idempotencyKeys.teamId, team.id), eq(idempotencyKeys.key, idempotencyKey)));
          }
        });

        return jsonError(
          c,
          500,
          "application_error",
          "Email was saved but could not be queued for delivery. Retry the request.",
        );
      }
    }

    return c.json({ id: createdEmailId }, 200);
  });

  router.get("/", requireFullPermission, async (c) => {
    const parsedQuery = listEmailsQuerySchema.safeParse(c.req.query());
    if (!parsedQuery.success) {
      return jsonError(
        c,
        400,
        "validation_error",
        parsedQuery.error.issues[0]?.message ?? "Invalid query parameters.",
      );
    }

    const team = c.get("team");
    const { limit, offset, status, scheduled, after, before } = parsedQuery.data;
    const conditions = [eq(emails.teamId, team.id)];
    if (status) conditions.push(eq(emails.status, status));
    if (scheduled === true) conditions.push(sql`${emails.scheduledAt} is not null`);
    else if (scheduled === false) conditions.push(sql`${emails.scheduledAt} is null`);
    if (after) conditions.push(gt(emails.createdAt, new Date(after)));
    if (before) conditions.push(lte(emails.createdAt, new Date(before)));
    const whereClause = and(...conditions);

    const [rows, countRows] = await Promise.all([
      db
        .select()
        .from(emails)
        .where(whereClause)
        .orderBy(desc(emails.createdAt), desc(emails.id))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(emails)
        .where(whereClause),
    ]);

    const total = countRows[0]?.count ?? 0;
    return c.json({
      object: "list",
      data: rows.map((row) => formatEmailSummary(row)),
      has_more: offset + rows.length < total,
      pagination: { limit, offset, total },
    });
  });

  router.get("/:id", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Email not found.");
    }

    const team = c.get("team");
    const [email] = await db
      .select()
      .from(emails)
      .where(and(eq(emails.id, id), eq(emails.teamId, team.id)))
      .limit(1);

    if (!email) {
      return jsonError(c, 404, "not_found", "Email not found.");
    }

    const events = await db
      .select()
      .from(emailEvents)
      .where(eq(emailEvents.emailId, email.id))
      .orderBy(asc(emailEvents.createdAt));

    const lastEvent = events.at(-1)?.type ?? email.status;
    return c.json({
      ...formatEmailSummary(email, lastEvent),
      html: email.html,
      text: email.text,
      headers: email.headers,
      tags: email.tags,
      attachments: email.attachments ?? null,
      events: events.map((ev) => ({
        id: ev.id,
        type: ev.type,
        recipient: ev.recipient,
        payload: ev.payload,
        created_at: ev.createdAt.toISOString(),
      })),
    });
  });

  router.post("/:id/cancel", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Email not found.");
    }

    const team = c.get("team");
    const [email] = await db
      .select()
      .from(emails)
      .where(and(eq(emails.id, id), eq(emails.teamId, team.id)))
      .limit(1);

    if (!email) {
      return jsonError(c, 404, "not_found", "Email not found.");
    }

    if (email.status !== "queued" || !email.scheduledAt) {
      return jsonError(
        c,
        409,
        "email_not_cancelable",
        "Only scheduled emails that are still queued can be canceled.",
      );
    }

    let canceledRow: typeof emails.$inferSelect | undefined;
    let canceledEvent: typeof emailEvents.$inferSelect | undefined;
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(emails)
        .set({ status: "canceled", lastError: "Canceled by user." })
        .where(
          and(
            eq(emails.id, email.id),
            eq(emails.teamId, team.id),
            eq(emails.status, "queued"),
          ),
        )
        .returning();

      if (!updated) return;
      canceledRow = updated;
      const [event] = await tx
        .insert(emailEvents)
        .values({
          emailId: email.id,
          type: "canceled",
          recipient: email.to[0] ?? null,
          payload: { canceled_at: new Date().toISOString() },
        })
        .returning();
      canceledEvent = event;
    });

    if (!canceledRow) {
      return jsonError(
        c,
        409,
        "email_not_cancelable",
        "Only scheduled emails that are still queued can be canceled.",
      );
    }

    if (canceledEvent) {
      await enqueueWebhookDeliveries(db, boss, team.id, canceledRow, canceledEvent);
    }

    return c.json(formatEmailSummary(canceledRow, "canceled"));
  });

  return router;
}
