import crypto from "node:crypto";
import {
  WEBHOOK_ID_HEADER,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_SIGNATURE_TOLERANCE_SECONDS,
  WEBHOOK_TIMESTAMP_HEADER,
} from "./constants.js";

export function canonicalizeJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeJson);
  }

  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      const entry = source[key];
      if (entry !== undefined) {
        sorted[key] = canonicalizeJson(entry);
      }
    }
    return sorted;
  }

  return value;
}

export function stringifyWebhookPayload(payload: unknown): string {
  return JSON.stringify(canonicalizeJson(payload));
}

export function getWebhookSignedPayload(timestamp: number, rawBody: string) {
  return `${timestamp}.${rawBody}`;
}

export function createWebhookSignature(
  secret: string,
  timestamp: number,
  rawBody: string,
): string {
  const digest = crypto
    .createHmac("sha256", secret)
    .update(getWebhookSignedPayload(timestamp, rawBody))
    .digest("hex");
  return `sha256=${digest}`;
}

export function verifyWebhookSignature(options: {
  secret: string;
  timestampHeader: string | undefined;
  signatureHeader: string | undefined;
  rawBody: string;
  nowSeconds?: number;
}): boolean {
  const { secret, timestampHeader, signatureHeader, rawBody } = options;

  if (!timestampHeader || !signatureHeader) {
    return false;
  }

  if (!/^\d+$/.test(timestampHeader)) {
    return false;
  }

  const timestamp = Number(timestampHeader);
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) {
    return false;
  }

  const nowSeconds = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestamp) > WEBHOOK_SIGNATURE_TOLERANCE_SECONDS) {
    return false;
  }

  const match = /^sha256=([0-9a-fA-F]{64})$/.exec(signatureHeader.trim());
  if (!match?.[1]) {
    return false;
  }

  const expected = createWebhookSignature(secret, timestamp, rawBody);
  const expectedDigest = expected.slice("sha256=".length);
  const receivedDigest = match[1].toLowerCase();

  const expectedBuffer = Buffer.from(expectedDigest, "hex");
  const receivedBuffer = Buffer.from(receivedDigest, "hex");
  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export function buildWebhookHeaders(options: {
  deliveryId: string;
  secret: string;
  timestamp: number;
  rawBody: string;
}): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "User-Agent": "Dispatchr/0.1",
    [WEBHOOK_SIGNATURE_HEADER]: createWebhookSignature(
      options.secret,
      options.timestamp,
      options.rawBody,
    ),
    [WEBHOOK_TIMESTAMP_HEADER]: String(options.timestamp),
    [WEBHOOK_ID_HEADER]: options.deliveryId,
  };
}
