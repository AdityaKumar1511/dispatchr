import { type Database } from "@dispatchr/db";
import {
  WEBHOOK_DELIVERY_QUEUE,
  WEBHOOK_ID_HEADER,
  WEBHOOK_SIGNATURE_HEADER,
  WEBHOOK_TIMESTAMP_HEADER,
} from "@dispatchr/webhooks";
import type PgBoss from "pg-boss";
import { beforeEach, describe, expect, it, vi } from "vitest";

const postWebhookMock = vi.hoisted(() => vi.fn());

vi.mock("@dispatchr/webhooks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dispatchr/webhooks")>();
  return { ...actual, postWebhook: postWebhookMock };
});

import { handleDeliverWebhookJob } from "../src/handlers/deliver-webhook.js";

interface DeliveryState {
  delivery: Record<string, unknown>;
  endpoint: Record<string, unknown>;
}

function createMockDb(state: DeliveryState): Database {
  const db: Record<string, unknown> = {
    select: () => {
      const builder: Record<string, unknown> = {
        from: () => builder,
        innerJoin: () => builder,
        where: () => builder,
        limit: () => builder,
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve([
            { delivery: state.delivery, endpoint: state.endpoint },
          ]).then(resolve),
      };
      return builder;
    },
    update: () => {
      let updates: Record<string, unknown> = {};
      const apply = () => {
        Object.assign(state.delivery, updates);
        return [state.delivery];
      };
      const builder: Record<string, unknown> = {
        set: (value: Record<string, unknown>) => {
          updates = value;
          return builder;
        },
        where: () => builder,
        returning: () => Promise.resolve(apply()),
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve(apply()).then(resolve),
      };
      return builder;
    },
  };

  return db as unknown as Database;
}

describe("worker webhook delivery", () => {
  const deliveryId = "33333333-3333-4333-8333-333333333333";
  const endpointId = "44444444-4444-4444-8444-444444444444";

  let state: DeliveryState;
  let bossSendMock: ReturnType<typeof vi.fn>;
  let boss: PgBoss;

  beforeEach(() => {
    postWebhookMock.mockReset();
    postWebhookMock.mockResolvedValue({
      statusCode: 200,
      body: "ok",
      headers: {},
    });

    state = {
      delivery: {
        id: deliveryId,
        endpointId,
        emailEventId: "55555555-5555-4555-8555-555555555555",
        eventType: "email.sent",
        payload: { type: "email.sent", data: { email_id: "email-1" } },
        status: "pending",
        attempts: 0,
        responseCode: null,
        responseBody: null,
        lastError: null,
        nextRetryAt: null,
        deliveredAt: null,
        createdAt: new Date(),
      },
      endpoint: {
        id: endpointId,
        teamId: "22222222-2222-4222-8222-222222222222",
        url: "https://example.com/webhooks/dispatchr",
        secret: "whsec_test_secret",
        events: ["email.sent"],
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };

    bossSendMock = vi.fn(async () => "retry-job");
    boss = { send: bossSendMock } as unknown as PgBoss;
  });

  function job(attempt = 1): PgBoss.Job<{ deliveryId: string; attempt: number }> {
    return {
      id: `webhook-job-${attempt}`,
      name: WEBHOOK_DELIVERY_QUEUE,
      data: { deliveryId, attempt },
      expireInSeconds: 900,
    };
  }

  it("signs the raw body and marks a 2xx response delivered", async () => {
    await handleDeliverWebhookJob(createMockDb(state), boss, job());

    expect(postWebhookMock).toHaveBeenCalledTimes(1);
    const [url, rawBody, headers] = postWebhookMock.mock.calls[0] ?? [];
    expect(url).toBe("https://example.com/webhooks/dispatchr");
    expect(rawBody).toContain('"type":"email.sent"');
    expect(String(headers?.[WEBHOOK_ID_HEADER])).toBe(deliveryId);
    expect(String(headers?.[WEBHOOK_TIMESTAMP_HEADER])).toMatch(/^\d+$/);
    expect(String(headers?.[WEBHOOK_SIGNATURE_HEADER])).toMatch(/^sha256=[0-9a-f]{64}$/);

    expect(state.delivery.status).toBe("delivered");
    expect(state.delivery.attempts).toBe(1);
    expect(state.delivery.responseCode).toBe(200);
    expect(state.delivery.deliveredAt).toBeInstanceOf(Date);
    expect(bossSendMock).not.toHaveBeenCalled();
  });

  it("retries a failed response with exponential backoff", async () => {
    postWebhookMock.mockResolvedValue({
      statusCode: 500,
      body: "server error",
      headers: {},
    });

    await handleDeliverWebhookJob(createMockDb(state), boss, job());

    expect(state.delivery.status).toBe("retrying");
    expect(state.delivery.attempts).toBe(1);
    expect(state.delivery.responseCode).toBe(500);
    expect(state.delivery.nextRetryAt).toBeInstanceOf(Date);
    expect(bossSendMock).toHaveBeenCalledWith(
      WEBHOOK_DELIVERY_QUEUE,
      { deliveryId, attempt: 2 },
      { startAfter: 30, retryLimit: 0 },
    );
  });

  it("marks the delivery failed after the final attempt", async () => {
    postWebhookMock.mockResolvedValue({
      statusCode: 503,
      body: "unavailable",
      headers: {},
    });

    await handleDeliverWebhookJob(createMockDb(state), boss, job(5));

    expect(state.delivery.status).toBe("failed");
    expect(state.delivery.attempts).toBe(5);
    expect(state.delivery.nextRetryAt).toBeNull();
    expect(bossSendMock).not.toHaveBeenCalled();
  });

  it("records a transport error and enqueues a retry", async () => {
    postWebhookMock.mockRejectedValue(new Error("Private webhook URL blocked."));

    await handleDeliverWebhookJob(createMockDb(state), boss, job());

    expect(state.delivery.status).toBe("retrying");
    expect(String(state.delivery.lastError)).toContain("Private webhook URL blocked");
    expect(bossSendMock).toHaveBeenCalledWith(
      WEBHOOK_DELIVERY_QUEUE,
      { deliveryId, attempt: 2 },
      { startAfter: 30, retryLimit: 0 },
    );
  });

  it("stops delivery and marks failed when endpoint is disabled", async () => {
    state.endpoint.active = false;

    await handleDeliverWebhookJob(createMockDb(state), boss, job());

    expect(postWebhookMock).not.toHaveBeenCalled();
    expect(bossSendMock).not.toHaveBeenCalled();
    expect(state.delivery.status).toBe("failed");
    expect(String(state.delivery.lastError)).toContain("disabled");
  });

  it("skips delivery when already claimed by another worker", async () => {
    const db = createMockDb(state);
    (db as unknown as Record<string, unknown>).update = () => {
      const builder: Record<string, unknown> = {
        set: () => builder,
        where: () => builder,
        returning: () => Promise.resolve([]),
        then: (resolve: (v: unknown) => unknown) => Promise.resolve([]).then(resolve),
      };
      return builder;
    };

    await handleDeliverWebhookJob(db, boss, job());

    expect(postWebhookMock).not.toHaveBeenCalled();
    expect(bossSendMock).not.toHaveBeenCalled();
  });
});
