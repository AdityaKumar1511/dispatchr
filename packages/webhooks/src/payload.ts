import type { Email, EmailEvent } from "@dispatchr/db";
import type { WebhookEventType } from "./constants.js";

export function buildWebhookPayload(
  email: Pick<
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
  >,
  emailEvent: Pick<EmailEvent, "id" | "type" | "recipient" | "payload" | "createdAt">,
  eventType: WebhookEventType,
): Record<string, unknown> {
  return {
    object: "event",
    id: emailEvent.id,
    type: eventType,
    created_at: emailEvent.createdAt.toISOString(),
    data: {
      email_id: email.id,
      from: email.from,
      to: email.to,
      cc: email.cc ?? [],
      bcc: email.bcc ?? [],
      reply_to: email.replyTo ?? null,
      subject: email.subject,
      status: email.status,
      provider_id: email.providerId ?? null,
      last_error: email.lastError ?? null,
      recipient: emailEvent.recipient ?? null,
      event_payload: emailEvent.payload ?? {},
    },
  } satisfies Record<string, unknown>;
}
