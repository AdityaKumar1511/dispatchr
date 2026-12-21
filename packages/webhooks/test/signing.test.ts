import { describe, expect, it } from "vitest";
import {
  WEBHOOK_ID_HEADER,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
} from "../src/constants.js";
import {
  buildWebhookHeaders,
  createWebhookSignature,
  stringifyWebhookPayload,
  verifyWebhookSignature,
} from "../src/signing.js";

describe("webhook signing", () => {
  const secret = "whsec_test_secret";
  const timestamp = 1_700_000_000;
  const rawBody = `{"type":"email.sent"}`;
  const expectedDigest =
    "70c71d9eb67c995ef301f27e0770e9820f4d85b2a69e630c31992de31edd3025";

  it("matches the known HMAC-SHA256 vector", () => {
    expect(createWebhookSignature(secret, timestamp, rawBody)).toBe(
      `sha256=${expectedDigest}`,
    );
  });

  it("verifies a valid signature", () => {
    const signature = createWebhookSignature(secret, timestamp, rawBody);
    expect(
      verifyWebhookSignature({
        secret,
        timestampHeader: String(timestamp),
        signatureHeader: signature,
        rawBody,
        nowSeconds: timestamp,
      }),
    ).toBe(true);
  });

  it("rejects a tampered body", () => {
    const signature = createWebhookSignature(secret, timestamp, rawBody);
    expect(
      verifyWebhookSignature({
        secret,
        timestampHeader: String(timestamp),
        signatureHeader: signature,
        rawBody: `{"type":"email.failed"}`,
        nowSeconds: timestamp,
      }),
    ).toBe(false);
  });

  it("rejects a wrong secret", () => {
    const signature = createWebhookSignature(secret, timestamp, rawBody);
    expect(
      verifyWebhookSignature({
        secret: "whsec_wrong",
        timestampHeader: String(timestamp),
        signatureHeader: signature,
        rawBody,
        nowSeconds: timestamp,
      }),
    ).toBe(false);
  });

  it("rejects a stale timestamp", () => {
    const signature = createWebhookSignature(secret, timestamp, rawBody);
    expect(
      verifyWebhookSignature({
        secret,
        timestampHeader: String(timestamp),
        signatureHeader: signature,
        rawBody,
        nowSeconds: timestamp + 301,
      }),
    ).toBe(false);
  });

  it("rejects malformed headers", () => {
    expect(
      verifyWebhookSignature({
        secret,
        timestampHeader: "not-a-number",
        signatureHeader: `sha256=${expectedDigest}`,
        rawBody,
        nowSeconds: timestamp,
      }),
    ).toBe(false);

    expect(
      verifyWebhookSignature({
        secret,
        timestampHeader: String(timestamp),
        signatureHeader: expectedDigest,
        rawBody,
        nowSeconds: timestamp,
      }),
    ).toBe(false);

    expect(
      verifyWebhookSignature({
        secret,
        timestampHeader: undefined,
        signatureHeader: `sha256=${expectedDigest}`,
        rawBody,
        nowSeconds: timestamp,
      }),
    ).toBe(false);
  });

  it("canonicalizes payload keys deterministically", () => {
    expect(
      stringifyWebhookPayload({ b: 1, a: { d: 2, c: 3 }, skipped: undefined }),
    ).toBe(`{"a":{"c":3,"d":2},"b":1}`);
  });

  it("builds all required delivery headers", () => {
    const headers = buildWebhookHeaders({
      deliveryId: "delivery-1",
      secret,
      timestamp,
      rawBody,
    });

    expect(headers[WEBHOOK_SIGNATURE_HEADER]).toBe(
      `sha256=${expectedDigest}`,
    );
    expect(headers[WEBHOOK_TIMESTAMP_HEADER]).toBe(String(timestamp));
    expect(headers[WEBHOOK_ID_HEADER]).toBe("delivery-1");
    expect(headers["Content-Type"]).toBe("application/json");
  });
});
