import { type Database, getTableName } from "@dispatchr/db";
import type { EmailProvider } from "@dispatchr/providers";
import { WEBHOOK_DELIVERY_QUEUE } from "@dispatchr/webhooks";
import type PgBoss from "pg-boss";
import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  handleSendEmailJob,
  MAX_ATTEMPTS,
  RETRY_DELAYS_SECONDS,
  SEND_EMAIL_QUEUE,
  type SendEmailJobData,
} from "../src/handlers/send-email.js";

interface WorkerTestState {
  email: Record<string, unknown> | null;
  suppressions: Array<{ teamId: string; address: string; reason: string }>;
  events: Array<Record<string, unknown>>;
  endpoints: Array<Record<string, unknown>>;
  deliveries: Array<Record<string, unknown>>;
}

function makeRow(payload: Record<string, unknown>) {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...payload,
  };
}

function createWorkerMockDb(state: WorkerTestState): Database {
  const db: Record<string, unknown> = {
    transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),
    select: () => {
      let tableName = "";
      const builder: Record<string, unknown> = {
        from: (table: unknown) => {
          tableName = getTableName(table as never);
          return builder;
        },
        where: () => builder,
        limit: () => builder,
        then: (resolve: (val: unknown) => unknown) => {
          if (tableName === "emails") {
            return Promise.resolve(state.email ? [state.email] : []).then(
              resolve,
            );
          }
          if (tableName === "suppressions") {
            return Promise.resolve(state.suppressions).then(resolve);
          }
          if (tableName === "webhook_endpoints") {
            return Promise.resolve(state.endpoints).then(resolve);
          }
          return Promise.resolve([]).then(resolve);
        },
      };
      return builder;
    },
    update: (table: unknown) => {
      const tableName = getTableName(table as never);
      let updates: Record<string, unknown> = {};
      const builder: Record<string, unknown> = {
        set: (val: Record<string, unknown>) => {
          updates = val;
          return builder;
        },
        where: () => builder,
        then: (resolve: (val: unknown) => unknown) => {
          if (tableName === "emails" && state.email) {
            Object.assign(state.email, updates);
          }
          return Promise.resolve(state.email ? [state.email] : []).then(resolve);
        },
      };
      return builder;
    },
    insert: (table: unknown) => {
      const tableName = getTableName(table as never);
      let payload: Record<string, unknown> = {};
      let row: Record<string, unknown> = {};

      const execute = () => {
        if (tableName === "email_events") {
          row = makeRow(payload);
          state.events.push(row);
        } else if (tableName === "webhook_deliveries") {
          row = makeRow(payload);
          state.deliveries.push(row);
        } else {
          row = makeRow(payload);
        }
        return [row];
      };

      const builder: Record<string, unknown> = {
        values: (val: Record<string, unknown>) => {
          payload = val;
          return builder;
        },
        returning: () => Promise.resolve(execute()),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve(execute()).then(resolve),
      };
      return builder;
    },
  };

  return db as unknown as Database;
}

describe("worker send-email suppression and retry handling", () => {
  const emailId = "11111111-1111-4111-8111-111111111111";
  const teamId = "22222222-2222-4222-8222-222222222222";

  let state: WorkerTestState;
  let sendMock: ReturnType<typeof vi.fn>;
  let bossSendMock: ReturnType<typeof vi.fn>;
  let provider: EmailProvider;
  let boss: PgBoss;

  beforeEach(() => {
    state = {
      email: {
        id: emailId,
        teamId,
        from: "Dispatchr <hello@example.com>",
        to: ["Alice <alice@example.org>"],
        cc: ["Suppressed User <blocked@example.org>"],
        bcc: null,
        replyTo: null,
        subject: "Test",
        html: "<p>Hello</p>",
        text: "Hello",
        headers: null,
        tags: null,
        attachments: null,
        status: "queued",
        providerId: null,
        lastError: null,
      },
      suppressions: [],
      events: [],
      endpoints: [],
      deliveries: [],
    };

    sendMock = vi.fn(async () => ({ providerId: "<msg-123@example.com>" }));
    bossSendMock = vi.fn(async () => "job-1");
    provider = {
      name: "smtp",
      send: sendMock as unknown as EmailProvider["send"],
      createDomain: vi.fn(async () => []),
      getDomainStatus: vi.fn(async () => "verified" as const),
    };
    boss = { send: bossSendMock } as unknown as PgBoss;
  });

  it("skips sending and marks email 'suppressed' when any recipient is suppressed", async () => {
    state.suppressions = [
      { teamId, address: "blocked@example.org", reason: "bounce" },
    ];

    const job: PgBoss.Job<SendEmailJobData> = {
      id: "job-1",
      name: SEND_EMAIL_QUEUE,
      data: { emailId },
      expireInSeconds: 900,
    };

    await handleSendEmailJob(createWorkerMockDb(state), boss, provider, job);

    expect(sendMock).not.toHaveBeenCalled();
    expect(bossSendMock).not.toHaveBeenCalled();
    expect(state.email?.status).toBe("suppressed");
    expect(String(state.email?.lastError)).toContain("blocked@example.org");
    expect(state.events).toHaveLength(1);
    expect(state.events[0]?.type).toBe("suppressed");
  });

  it("sends email and records 'sent' event when no recipient is suppressed", async () => {
    const job: PgBoss.Job<SendEmailJobData> = {
      id: "job-2",
      name: SEND_EMAIL_QUEUE,
      data: { emailId },
      expireInSeconds: 900,
    };

    await handleSendEmailJob(createWorkerMockDb(state), boss, provider, job);

    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(state.email?.status).toBe("sent");
    expect(state.email?.providerId).toBe("<msg-123@example.com>");
    expect(state.events).toHaveLength(1);
    expect(state.events[0]?.type).toBe("sent");
  });

  it("retries with exponential backoff (30s, 2m, 10m, 1h) and marks 'failed' after 5 failures", async () => {
    sendMock.mockRejectedValue(new Error("SMTP connection refused"));

    for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt++) {
      bossSendMock.mockClear();
      await handleSendEmailJob(createWorkerMockDb(state), boss, provider, {
        id: `job-attempt-${attempt}`,
        name: SEND_EMAIL_QUEUE,
        data: { emailId, attempt },
        expireInSeconds: 900,
      });

      expect(state.email?.status).toBe("queued");
      expect(bossSendMock).toHaveBeenCalledWith(
        SEND_EMAIL_QUEUE,
        { emailId, attempt: attempt + 1 },
        { startAfter: RETRY_DELAYS_SECONDS[attempt - 1], retryLimit: 0 },
      );
    }

    bossSendMock.mockClear();
    await handleSendEmailJob(createWorkerMockDb(state), boss, provider, {
      id: "job-attempt-5",
      name: SEND_EMAIL_QUEUE,
      data: { emailId, attempt: MAX_ATTEMPTS },
      expireInSeconds: 900,
    });

    expect(bossSendMock).not.toHaveBeenCalled();
    expect(state.email?.status).toBe("failed");
    expect(state.email?.lastError).toBe("SMTP connection refused");
    expect(state.events).toHaveLength(1);
    expect(state.events[0]?.type).toBe("failed");
  });

  it("enqueues one webhook delivery per matching active endpoint", async () => {
    state.endpoints = [
      {
        id: "endpoint-1",
        teamId,
        url: "https://example.com/hook",
        secret: "whsec_one",
        events: ["email.sent"],
        active: true,
      },
      {
        id: "endpoint-2",
        teamId,
        url: "https://example.com/other",
        secret: "whsec_two",
        events: ["email.bounced"],
        active: true,
      },
      {
        id: "endpoint-3",
        teamId,
        url: "https://example.com/paused",
        secret: "whsec_three",
        events: ["email.sent"],
        active: false,
      },
    ];

    await handleSendEmailJob(createWorkerMockDb(state), boss, provider, {
      id: "job-webhooks",
      name: SEND_EMAIL_QUEUE,
      data: { emailId },
      expireInSeconds: 900,
    });

    expect(state.deliveries).toHaveLength(1);
    expect(state.deliveries[0]?.eventType).toBe("email.sent");
    expect(state.deliveries[0]?.endpointId).toBe("endpoint-1");
    expect(bossSendMock).toHaveBeenCalledWith(
      WEBHOOK_DELIVERY_QUEUE,
      { deliveryId: state.deliveries[0]?.id, attempt: 1 },
      { retryLimit: 0 },
    );
  });
});
