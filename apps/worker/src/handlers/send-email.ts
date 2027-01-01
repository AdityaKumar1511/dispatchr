import {
  and,
  type Database,
  type EmailEvent,
  emailEvents,
  emails,
  domains,
  eq,
  inArray,
  suppressions,
  trackedLinks,
} from "@dispatchr/db";
import {
  buildMessageId,
  buildRawMimeMessage,
  type EmailProvider,
  extractEmailAddress,
  type SendEmailInput,
  SmtpAmbiguousError,
} from "@dispatchr/providers";
import { enqueueWebhookDeliveries } from "@dispatchr/webhooks";
import type PgBoss from "pg-boss";
import { resolveTeamEmailProvider } from "../lib/team-smtp.js";
import { injectOpenPixel, rewriteTrackedLinks } from "../lib/tracking.js";

export const SEND_EMAIL_QUEUE = "send-email";
export const RETRY_DELAYS_SECONDS = [30, 120, 600, 3600] as const;
export const MAX_ATTEMPTS = RETRY_DELAYS_SECONDS.length + 1; // 5 failures -> 'failed'

export interface SendEmailJobData {
  emailId: string;
  attempt?: number;
}

function collectNormalizedRecipients(email: typeof emails.$inferSelect): string[] {
  const all = [
    ...email.to,
    ...(email.cc ?? []),
    ...(email.bcc ?? []),
  ].map(extractEmailAddress);

  return [...new Set(all)];
}

async function dispatchEmailEventWebhooks(
  db: Database,
  boss: PgBoss,
  email: typeof emails.$inferSelect,
  event: EmailEvent | undefined,
): Promise<void> {
  if (!event) {
    console.warn(`[worker] Email ${email.id} event insert returned no row.`);
    return;
  }

  await enqueueWebhookDeliveries(db, boss, email.teamId, email, event);
}

function getTrackingBaseUrl(): string {
  const raw =
    process.env.TRACKING_BASE_URL ??
    process.env.API_BASE_URL ??
    `http://localhost:${process.env.PORT ?? "3001"}`;
  return raw.replace(/\/+$/, "");
}

export async function handleSendEmailJob(
  db: Database,
  boss: PgBoss,
  provider: EmailProvider,
  job: PgBoss.Job<SendEmailJobData>,
): Promise<void> {
  const { emailId } = job.data;
  const attempt = job.data.attempt ?? 1;

  const [row] = await db
    .select({ email: emails, domain: domains })
    .from(emails)
    .leftJoin(domains, eq(emails.domainId, domains.id))
    .where(eq(emails.id, emailId))
    .limit(1);

  const email = row?.email;
  const domain = row?.domain ?? null;

  if (!email) {
    console.warn(`[worker] Email ${emailId} not found; skipping job ${job.id}.`);
    return;
  }

  if (email.status !== "queued") {
    console.log(
      `[worker] Email ${emailId} already in status "${email.status}"; skipping job ${job.id}.`,
    );
    return;
  }

  const recipientAddresses = collectNormalizedRecipients(email);

  if (recipientAddresses.length > 0) {
    const matchedSuppressions = await db
      .select()
      .from(suppressions)
      .where(
        and(
          eq(suppressions.teamId, email.teamId),
          inArray(suppressions.address, recipientAddresses),
        ),
      );

    if (matchedSuppressions.length > 0) {
      const suppressedList = matchedSuppressions.map((s) => s.address);
      const summary = `Suppressed recipient(s): ${suppressedList.join(", ")}`;

      let suppressedEvent: EmailEvent | undefined;

      await db.transaction(async (tx) => {
        await tx
          .update(emails)
          .set({
            status: "suppressed",
            lastError: summary,
          })
          .where(eq(emails.id, email.id));

        const [event] = await tx
          .insert(emailEvents)
          .values({
            emailId: email.id,
            type: "suppressed",
            recipient: matchedSuppressions[0]?.address ?? null,
            payload: {
              addresses: suppressedList,
              reasons: matchedSuppressions.map((s) => ({
                address: s.address,
                reason: s.reason,
              })),
            },
          })
          .returning();

        suppressedEvent = event;
      });

      await dispatchEmailEventWebhooks(db, boss, email, suppressedEvent);

      console.log(`[worker] Email ${email.id} suppressed (${suppressedList.join(", ")}).`);
      return;
    }
  }

  let html = email.html ?? undefined;
  if (html && domain) {
    const baseUrl = getTrackingBaseUrl();
    if (domain.trackClicks) {
      const rewritten = rewriteTrackedLinks(html, baseUrl);
      html = rewritten.html;
      await db.transaction(async (tx) => {
        await tx.delete(trackedLinks).where(eq(trackedLinks.emailId, email.id));
        if (rewritten.links.length > 0) {
          await tx.insert(trackedLinks).values(
            rewritten.links.map((link) => ({
              id: link.id,
              emailId: email.id,
              url: link.url,
            })),
          );
        }
      });
    }
    if (domain.trackOpens) {
      html = injectOpenPixel(html, baseUrl, email.id);
    }
  }

  const pinnedMessageId = email.messageId || buildMessageId(email.from, email.id);
  if (!email.messageId) {
    await db
      .update(emails)
      .set({ messageId: pinnedMessageId })
      .where(eq(emails.id, email.id));
    email.messageId = pinnedMessageId;
  }

  const message: SendEmailInput = {
    from: email.from,
    to: email.to,
    cc: email.cc ?? undefined,
    bcc: email.bcc ?? undefined,
    replyTo: email.replyTo ?? undefined,
    subject: email.subject,
    html,
    text: email.text ?? undefined,
    headers: email.headers ?? undefined,
    tags: email.tags ?? undefined,
    messageId: pinnedMessageId,
    attachments: email.attachments?.map((att) => ({
      filename: att.filename,
      content: att.content,
      contentType: att.contentType,
    })),
  };

  let resolved: Awaited<ReturnType<typeof resolveTeamEmailProvider>> | undefined;
  try {
    resolved = await resolveTeamEmailProvider(db, provider, email.teamId);
    const raw = await buildRawMimeMessage(message);
    const { providerId } = await resolved.provider.send({ ...message, raw });

    let sentEvent: EmailEvent | undefined;

    await db.transaction(async (tx) => {
      await tx
        .update(emails)
        .set({
          providerId,
          status: "sent",
          lastError: null,
        })
        .where(eq(emails.id, email.id));

      const [event] = await tx
        .insert(emailEvents)
        .values({
          emailId: email.id,
          type: "sent",
          recipient: email.to[0] ?? null,
          payload: {
            provider: resolved?.providerLabel ?? provider.name,
            provider_id: providerId,
            message_id: pinnedMessageId,
          },
        })
        .returning();

      sentEvent = event;
    });

    await dispatchEmailEventWebhooks(db, boss, email, sentEvent);

    console.log(
      `[worker] Sent email ${email.id} via ${resolved.providerLabel} (providerId=${providerId})`,
    );
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);

    if (err instanceof SmtpAmbiguousError) {
      let uncertainEvent: EmailEvent | undefined;

      await db.transaction(async (tx) => {
        await tx
          .update(emails)
          .set({
            status: "uncertain",
            lastError: errorMessage,
            messageId: pinnedMessageId,
          })
          .where(eq(emails.id, email.id));

        const [event] = await tx
          .insert(emailEvents)
          .values({
            emailId: email.id,
            type: "uncertain",
            recipient: email.to[0] ?? null,
            payload: {
              error: errorMessage,
              phase: err.phase,
              code: err.code ?? null,
              message_id: pinnedMessageId,
              attempts: attempt,
            },
          })
          .returning();

        uncertainEvent = event;
      });

      await dispatchEmailEventWebhooks(db, boss, email, uncertainEvent);

      console.warn(
        `[worker] Uncertain delivery for email ${email.id} (messageId=${pinnedMessageId}); pausing retries: ${errorMessage}`,
      );
      return;
    }

    if (attempt < MAX_ATTEMPTS) {
      const delaySeconds = RETRY_DELAYS_SECONDS[attempt - 1] ?? 3600;

      await db
        .update(emails)
        .set({ lastError: errorMessage })
        .where(eq(emails.id, email.id));

      await boss.send(
        SEND_EMAIL_QUEUE,
        { emailId: email.id, attempt: attempt + 1 },
        { startAfter: delaySeconds, retryLimit: 0 },
      );

      console.warn(
        `[worker] Failed sending email ${email.id} (attempt ${attempt}/${MAX_ATTEMPTS}); retrying in ${delaySeconds}s: ${errorMessage}`,
      );
      return;
    }

    let failedEvent: EmailEvent | undefined;

    await db.transaction(async (tx) => {
      await tx
        .update(emails)
        .set({
          status: "failed",
          lastError: errorMessage,
        })
        .where(eq(emails.id, email.id));

      const [event] = await tx
        .insert(emailEvents)
        .values({
          emailId: email.id,
          type: "failed",
          recipient: email.to[0] ?? null,
          payload: {
            error: errorMessage,
            attempts: attempt,
          },
        })
        .returning();

      failedEvent = event;
    });

    await dispatchEmailEventWebhooks(db, boss, email, failedEvent);

    console.error(
      `[worker] Permanently failed email ${email.id} after ${attempt} attempts: ${errorMessage}`,
    );
  } finally {
    resolved?.close?.();
  }
}

