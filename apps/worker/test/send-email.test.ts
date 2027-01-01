import { type Database, getTableName } from "@dispatchr/db";
import {
  type EmailProvider,
  isAmbiguousSmtpError,
  SmtpAmbiguousError,
} from "@dispatchr/providers";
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
import { rewriteTrackedLinks } from "../src/lib/tracking.js";

interface WorkerTestState {
  email: Record<string, unknown> | null;
  domain: Record<string, unknown> | null;
  suppressions: Array<{ teamId: string; address: string; reason: string }>;
  events: Array<Record<string, unknown>>;
  endpoints: Array<Record<string, unknown>>;
  deliveries: Array<Record<string, unknown>>;
  tracked_links: Array<Record<string, unknown>>;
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
    select: (fields?: Record<string, unknown>) => {
      let tableName = "";
      const builder: Record<string, unknown> = {
        from: (table: unknown) => {
          tableName = getTableName(table as never);
          return builder;
        },
        leftJoin: () => builder,
        where: () => builder,
        limit: () => builder,
        then: (resolve: (val: unknown) => unknown) => {
          if (tableName === "emails") {
            if (state.email && fields && "domain" in fields) {
              return Promise.resolve([{ email: state.email, domain: state.domain }]).then(resolve);
            }
            return Promise.resolve(state.email ? [state.email] : []).then(resolve);
          }
          if (tableName === "suppressions") return Promise.resolve(state.suppressions).then(resolve);
          if (tableName === "webhook_endpoints") return Promise.resolve(state.endpoints).then(resolve);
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
        } else if (tableName === "tracked_links") {
          const rows = Array.isArray(payload) ? payload : [payload];
          const made = rows.map((item) => makeRow(item as Record<string, unknown>));
          state.tracked_links.push(...made);
          return made;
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
    delete: (table: unknown) => {
      const tableName = getTableName(table as never);
      return {
        where: () => {
          if (tableName === "tracked_links") {
            state.tracked_links = [];
          }
          return Promise.resolve([]);
        },
      };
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
        domainId: "33333333-3333-4333-8333-333333333333",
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
      domain: null,
      suppressions: [],
      events: [],
      endpoints: [],
      deliveries: [],
      tracked_links: [],
    };

    process.env.ALLOW_GLOBAL_SMTP_FALLBACK = "true";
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

  it("injects open pixel and rewrites http(s) links when domain tracking is enabled", async () => {
    process.env.TRACKING_BASE_URL = "https://api.dispatchr.test";
    state.email = {
      ...(state.email as Record<string, unknown>),
      html: "<html><body><a href=\"https://example.com/a\">A</a> <a href=\"mailto:x@example.com\">M</a></body></html>",
    };
    state.domain = { id: "33333333-3333-4333-8333-333333333333", trackOpens: true, trackClicks: true };

    await handleSendEmailJob(createWorkerMockDb(state), boss, provider, {
      id: "job-track",
      name: SEND_EMAIL_QUEUE,
      data: { emailId },
      expireInSeconds: 900,
    });

    expect(sendMock).toHaveBeenCalledTimes(1);
    const sentInput = (sendMock.mock.calls[0] as unknown[])[0] as { html?: string };
    expect(sentInput.html).toContain("/t/o/" + emailId + ".gif");
    expect(sentInput.html).toContain("/t/c/");
    expect(sentInput.html).not.toContain("https://example.com/a");
    expect(sentInput.html).toContain("mailto:x@example.com");
    expect(state.tracked_links.length).toBe(1);
    expect(state.tracked_links[0]?.url).toBe("https://example.com/a");
  });

  it("pins a stable Message-ID across retry attempts", async () => {
    sendMock.mockRejectedValue(new Error("SMTP connection refused"));

    await handleSendEmailJob(createWorkerMockDb(state), boss, provider, {
      id: "job-pin-1",
      name: SEND_EMAIL_QUEUE,
      data: { emailId, attempt: 1 },
      expireInSeconds: 900,
    });
    const firstMessageId = state.email?.messageId;
    expect(firstMessageId).toBe(`<${emailId}@example.com>`);

    await handleSendEmailJob(createWorkerMockDb(state), boss, provider, {
      id: "job-pin-2",
      name: SEND_EMAIL_QUEUE,
      data: { emailId, attempt: 2 },
      expireInSeconds: 900,
    });

    const firstCall = (sendMock.mock.calls[0] as unknown[])[0] as { messageId?: string };
    const secondCall = (sendMock.mock.calls[1] as unknown[])[0] as { messageId?: string };
    expect(firstCall.messageId).toBe(firstMessageId);
    expect(secondCall.messageId).toBe(firstMessageId);
  });

  it("marks email 'uncertain', skips retries, and emits email.uncertain webhook on post-DATA disconnect", async () => {
    state.endpoints = [
      {
        id: "endpoint-uncertain",
        teamId,
        url: "https://example.com/hook",
        secret: "whsec_uncertain",
        events: ["email.uncertain"],
        active: true,
      },
    ];
    sendMock.mockRejectedValue(
      new SmtpAmbiguousError("Connection closed unexpectedly after DATA", {
        code: "ECONNECTION",
        messageId: `<${emailId}@example.com>`,
      }),
    );

    await handleSendEmailJob(createWorkerMockDb(state), boss, provider, {
      id: "job-uncertain",
      name: SEND_EMAIL_QUEUE,
      data: { emailId, attempt: 1 },
      expireInSeconds: 900,
    });

    expect(state.email?.status).toBe("uncertain");
    expect(state.email?.messageId).toBe(`<${emailId}@example.com>`);
    expect(String(state.email?.lastError)).toContain("after DATA");
    expect(state.events).toHaveLength(1);
    expect(state.events[0]?.type).toBe("uncertain");
    expect((state.events[0]?.payload as Record<string, unknown>)?.message_id).toBe(
      `<${emailId}@example.com>`,
    );
    expect(state.deliveries).toHaveLength(1);
    expect(state.deliveries[0]?.eventType).toBe("email.uncertain");
    expect(bossSendMock).toHaveBeenCalledTimes(1);
    expect(bossSendMock).toHaveBeenCalledWith(
      WEBHOOK_DELIVERY_QUEUE,
      { deliveryId: state.deliveries[0]?.id, attempt: 1 },
      { retryLimit: 0 },
    );
  });
});

describe("isAmbiguousSmtpError", () => {
  it("flags socket drop/timeout only after DATA starts and without 4xx/5xx rejection", () => {
    expect(isAmbiguousSmtpError({ code: "ECONNECTION" }, true)).toBe(true);
    expect(isAmbiguousSmtpError({ code: "ETIMEDOUT" }, true)).toBe(true);
    expect(isAmbiguousSmtpError({ code: "ECONNECTION" }, false)).toBe(false);
    expect(isAmbiguousSmtpError({ code: "EENVELOPE", responseCode: 550 }, true)).toBe(false);
    expect(isAmbiguousSmtpError({ code: "EMESSAGE", responseCode: 451 }, true)).toBe(false);
    expect(isAmbiguousSmtpError({ code: "EAUTH", responseCode: 535 }, true)).toBe(false);
  });
});

describe("rewriteTrackedLinks", () => {
  it("decodes HTML entities and ignores comments, script, pre, and code blocks", () => {
    const html = [
      '<html><body>',
      '<a href="https://example.com/search?a=1&amp;b=2">Search</a>',
      '<!-- <a href="https://comment.example.com">Hidden</a> -->',
      '<script>const x = \'<a href="https://script.example.com">JS</a>\';</script>',
      '<code><a href="https://code.example.com">Code</a></code>',
      '<pre><a href="https://pre.example.com">Pre</a></pre>',
      '</body></html>',
    ].join("");

    const result = rewriteTrackedLinks(html, "https://api.dispatchr.test");
    expect(result.links).toHaveLength(1);
    expect(result.links[0]?.url).toBe("https://example.com/search?a=1&b=2");
    expect(result.html).toContain("https://comment.example.com");
    expect(result.html).toContain("https://script.example.com");
    expect(result.html).toContain("https://code.example.com");
    expect(result.html).toContain("https://pre.example.com");
  });
});
