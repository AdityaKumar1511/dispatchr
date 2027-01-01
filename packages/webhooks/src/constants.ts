export const WEBHOOK_DELIVERY_QUEUE = "deliver-webhook";

export const SUPPORTED_WEBHOOK_EVENTS = [
  "email.sent",
  "email.delivered",
  "email.bounced",
  "email.failed",
  "email.suppressed",
  "email.uncertain",
  "email.canceled",
] as const;

export type WebhookEventType = (typeof SUPPORTED_WEBHOOK_EVENTS)[number];

export const SUPPORTED_WEBHOOK_EVENT_SET: ReadonlySet<string> = new Set(
  SUPPORTED_WEBHOOK_EVENTS,
);

export const EMAIL_EVENT_TO_WEBHOOK_EVENT: Readonly<
  Record<string, WebhookEventType>
> = {
  sent: "email.sent",
  delivered: "email.delivered",
  bounced: "email.bounced",
  failed: "email.failed",
  suppressed: "email.suppressed",
  uncertain: "email.uncertain",
  canceled: "email.canceled",
};

export const WEBHOOK_RETRY_DELAYS_SECONDS = [30, 120, 600, 3600] as const;
export const WEBHOOK_MAX_ATTEMPTS = WEBHOOK_RETRY_DELAYS_SECONDS.length + 1;

export const WEBHOOK_SIGNATURE_HEADER = "X-Dispatchr-Signature";
export const WEBHOOK_TIMESTAMP_HEADER = "X-Dispatchr-Timestamp";
export const WEBHOOK_ID_HEADER = "X-Dispatchr-Id";
export const WEBHOOK_SIGNATURE_TOLERANCE_SECONDS = 5 * 60;
export const WEBHOOK_SECRET_PREFIX = "whsec_";

export const WEBHOOK_MAX_REDIRECTS = 3;
export const WEBHOOK_REQUEST_TIMEOUT_MS = 10_000;
export const WEBHOOK_MAX_RESPONSE_BYTES = 64 * 1024;
