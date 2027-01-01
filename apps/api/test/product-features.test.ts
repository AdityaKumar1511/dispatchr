import crypto from "node:crypto";
import { type Database, getTableName, PgDialect } from "@dispatchr/db";
import type PgBoss from "pg-boss";
import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { computeIdempotencyExpiresAt, IDEMPOTENCY_TTL_MS } from "../src/routes/emails.js";
import { createRateLimitMiddleware } from "../src/middleware/rate-limit.js";
import { hashApiKey } from "../src/lib/keys.js";
import type { AppEnv } from "../src/types.js";

const dialect = new PgDialect();
const SNAKE_TO_CAMEL: Record<string, string> = {
  team_id: "teamId",
  key_hash: "keyHash",
  domain_id: "domainId",
  last_used_at: "lastUsedAt",
  created_at: "createdAt",
  email_id: "emailId",
  reply_to: "replyTo",
  provider_id: "providerId",
  scheduled_at: "scheduledAt",
  last_error: "lastError",
  dkim_tokens: "dkimTokens",
  track_opens: "trackOpens",
  track_clicks: "trackClicks",
  verified_at: "verifiedAt",
  expires_at: "expiresAt",
  request_hash: "requestHash",
  response_status: "responseStatus",
  response_body: "responseBody",
  window_start: "windowStart",
  prev_count: "prevCount",
  updated_at: "updatedAt",
  api_key_id: "apiKeyId",
};

type Operator = "=" | ">" | "<=";
interface Filter { op: Operator; value: unknown; }
interface State {
  teams: any[];
  api_keys: any[];
  domains: any[];
  emails: any[];
  email_events: any[];
  idempotency_keys: any[];
  tracked_links: any[];
  api_key_rate_limits: any[];
  webhook_endpoints?: any[];
  webhook_deliveries?: any[];
}

function extractFilters(whereClause: unknown): Record<string, Filter> {
  if (!whereClause) return {};
  const { sql, params } = dialect.sqlToQuery(whereClause as never);
  const regex = /"([a-z_]+)"\."([a-z_]+)"\s*(=|>|<=)\s*\$(\d+)/g;
  const filters: Record<string, Filter> = {};
  let match: RegExpExecArray | null;
  while ((match = regex.exec(sql)) !== null) {
    const col = match[2];
    const op = match[3] as Operator;
    const index = Number(match[4]) - 1;
    if (col) filters[col] = { op, value: params[index] };
  }
  if (Object.keys(filters).length === 0) {
    const simple = /"([a-z_]+)"\s*(=|>|<=)\s*\$(\d+)/g;
    while ((match = simple.exec(sql)) !== null) {
      const col = match[1];
      const op = match[2] as Operator;
      const index = Number(match[3]) - 1;
      if (col) filters[col] = { op, value: params[index] };
    }
  }
  // Last resort for drizzle eq() shapes that vary by version.
  if (Object.keys(filters).length === 0 && params.length === 1) {
    const m = sql.match(/"([a-z_]+)"[^$]*\$\d+/);
    if (m?.[1]) filters[m[1]] = { op: "=", value: params[0] };
  }
  return filters;
}

function matchesRow(row: Record<string, unknown>, filters: Record<string, Filter>) {
  for (const [col, filter] of Object.entries(filters)) {
    const camel = SNAKE_TO_CAMEL[col] ?? col;
    const actual = col in row ? row[col] : row[camel];
    if (filter.op === "=") {
      if (actual !== filter.value && String(actual) !== String(filter.value)) return false;
      continue;
    }
    const left = actual instanceof Date ? actual.getTime() : typeof actual === "string" && !Number.isNaN(Date.parse(actual)) ? Date.parse(actual) : (actual as any);
    const right = filter.value instanceof Date ? filter.value.getTime() : typeof filter.value === "string" && !Number.isNaN(Date.parse(filter.value)) ? Date.parse(filter.value) : (filter.value as any);
    if (filter.op === ">" && !(left > right)) return false;
    if (filter.op === "<=" && !(left <= right)) return false;
  }
  return true;
}

function createMockDb(state: State): Database {
  const db: Record<string, unknown> = {
    execute: vi.fn(async () => ({ rows: [] })),
    transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),
    select: (fields?: Record<string, unknown>) => {
      let tableName = "";
      let whereClause: unknown;
      let limitValue: number | undefined;
      const builder: Record<string, unknown> = {
        from: (table: unknown) => { tableName = getTableName(table as never); return builder; },
        innerJoin: () => builder,
        leftJoin: () => builder,
        where: (clause: unknown) => { whereClause = clause; return builder; },
        orderBy: () => builder,
        limit: (n: number) => { limitValue = n; return builder; },
        offset: () => builder,
        for: () => builder,
        then: (resolve: (val: unknown) => unknown) => {
          let rows = [...((state as any)[tableName] ?? [])].filter((row: any) => matchesRow(row, extractFilters(whereClause)));
          if (limitValue !== undefined) rows = rows.slice(0, limitValue);

          if (fields) {
            // auth middleware: select({ apiKey: apiKeys, team: teams }).from(apiKeys).innerJoin(teams,...)
            if (tableName === "api_keys" && "apiKey" in fields && "team" in fields) {
              rows = rows.map((apiKey: any) => ({
                apiKey,
                team: (state.teams as any[]).find((t: any) => t.id === apiKey.teamId) ?? null,
              }));
            } else if (tableName === "emails" && "domain" in fields && "email" in fields) {
              rows = rows.map((email: any) => ({
                email,
                domain: (state.domains as any[]).find((d: any) => d.id === email.domainId) ?? null,
              }));
            } else if (tableName === "emails" && "domain" in fields) {
              rows = rows.map((email: any) => ({ email, domain: (state.domains as any[]).find((d: any) => d.id === email.domainId) ?? null }));
            } else {
              // For simple selects, returning the full row is safe enough for tests.
              rows = rows;
            }
          }
          return Promise.resolve(rows).then(resolve);
        },
      };
      return builder;
    },
    insert: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof State;
      let payload: any = {};
      let ignoreConflict = false;
      const builder: any = {
        values: (val: any) => { payload = val; return builder; },
        onConflictDoNothing: () => { ignoreConflict = true; return builder; },
        returning: () => {
          const rows = (state as any)[tableName] as any[];
          if (tableName === "idempotency_keys" && ignoreConflict) {
            const existing = rows.find((r: any) => r.teamId === payload.teamId && r.key === payload.key);
            if (existing) return Promise.resolve([]);
          }
          const row = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...payload };
          rows.push(row);
          return Promise.resolve([row]);
        },
        then: (resolve: any) => builder.returning().then(resolve),
      };
      return builder;
    },
    update: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof State;
      let updates: any = {};
      let whereClause: unknown;
      const builder: any = {
        set: (val: any) => { updates = val; return builder; },
        where: (clause: unknown) => { whereClause = clause; return builder; },
        returning: () => {
          const out: any[] = [];
          for (const row of (state as any)[tableName] as any[]) {
            if (matchesRow(row, extractFilters(whereClause))) { Object.assign(row, updates); out.push(row); }
          }
          return Promise.resolve(out);
        },
        then: (resolve: any) => builder.returning().then(resolve),
      };
      return builder;
    },
    delete: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof State;
      let whereClause: unknown;
      return {
        where: (clause: unknown) => {
          whereClause = clause;
          const rows = (state as any)[tableName] as any[];
          const removed: any[] = [];
          for (let i = rows.length - 1; i >= 0; i--) {
            if (matchesRow(rows[i], extractFilters(whereClause))) { removed.push(rows[i]); rows.splice(i, 1); }
          }
          return Promise.resolve(removed);
        },
      };
    },
  };
  return db as unknown as Database;
}

describe("product features", () => {
  const teamId = "11111111-1111-4111-8111-111111111111";
  const apiKeyId = "22222222-2222-4222-8222-222222222222";
  const domainId = "33333333-3333-4333-8333-333333333333";
  const rawApiKey = "re_test_product_1234567890";
  let state: State;
  let bossSend: ReturnType<typeof vi.fn>;
  let provider: any;

  beforeEach(() => {
    process.env.ALLOW_UNVERIFIED_DOMAINS = "true";
    process.env.RATE_LIMIT_ENABLED = "false";
    state = {
      teams: [{ id: teamId, name: "Acme", slug: "acme" }],
      api_keys: [{ id: apiKeyId, teamId, name: "k", keyHash: hashApiKey(rawApiKey), permission: "full", domainId: null, lastUsedAt: null, createdAt: new Date() }],
      domains: [{ id: domainId, teamId, name: "example.com", status: "verified", region: "us-east-1", dkimTokens: [], trackOpens: false, trackClicks: false, verifiedAt: new Date(), createdAt: new Date() }],
      emails: [],
      email_events: [],
      idempotency_keys: [],
      tracked_links: [],
      api_key_rate_limits: [],
      webhook_endpoints: [],
      webhook_deliveries: [],
    };
    bossSend = vi.fn(async () => "job-1");
    provider = { name: "smtp", send: vi.fn(), createDomain: vi.fn(async () => []), getDomainStatus: vi.fn(async () => "verified") };
  });

  it("returns transparent gif and logs opened event (approximate)", async () => {
    state.emails.push({ id: "44444444-4444-4444-8444-444444444444", teamId, domainId, from: "A <a@example.com>", to: ["b@example.com"], status: "sent", subject: "s", createdAt: new Date() });
    const app = createApp(createMockDb(state), { send: bossSend } as unknown as PgBoss, provider);
    const res = await app.request("/t/o/44444444-4444-4444-8444-444444444444.gif");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/gif");
    const body = Buffer.from(await res.arrayBuffer());
    expect(body.length).toBeGreaterThan(0);
    expect(state.email_events.filter((e: any) => e.type === "opened")).toHaveLength(1);
  });

  it("logs click and redirects for tracked http(s) link", async () => {
    state.emails.push({ id: "44444444-4444-4444-8444-444444444444", teamId, domainId, from: "A <a@example.com>", to: ["b@example.com"], status: "sent", subject: "s", createdAt: new Date() });
    state.tracked_links.push({ id: "55555555-5555-4555-8555-555555555555", emailId: "44444444-4444-4444-8444-444444444444", url: "https://example.org/docs", createdAt: new Date() });
    const app = createApp(createMockDb(state), { send: bossSend } as unknown as PgBoss, provider);
    const res = await app.request("/t/c/55555555-5555-4555-8555-555555555555");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://example.org/docs");
    expect(state.email_events.some((e: any) => e.type === "clicked" && e.emailId === "44444444-4444-4444-8444-444444444444")).toBe(true);
  });

  it("rejects non-http tracked link targets", async () => {
    state.emails.push({ id: "44444444-4444-4444-8444-444444444444", teamId, domainId, from: "A <a@example.com>", to: ["b@example.com"], status: "sent", subject: "s", createdAt: new Date() });
    state.tracked_links.push({ id: "55555555-5555-4555-8555-555555555556", emailId: "44444444-4444-4444-8444-444444444444", url: "javascript:alert(1)", createdAt: new Date() });
    const app = createApp(createMockDb(state), { send: bossSend } as unknown as PgBoss, provider);
    const res = await app.request("/t/c/55555555-5555-4555-8555-555555555556");
    expect(res.status).toBe(400);
  });

  it("cancels a scheduled queued email", async () => {
    state.emails.push({ id: "66666666-6666-4666-8666-666666666666", teamId, domainId, from: "A <a@example.com>", to: ["b@example.com"], status: "queued", subject: "s", scheduledAt: new Date(Date.now() + 3600000), createdAt: new Date(), lastError: null });
    const app = createApp(createMockDb(state), { send: bossSend } as unknown as PgBoss, provider);
    const res = await app.request("/emails/66666666-6666-4666-8666-666666666666/cancel", { method: "POST", headers: { Authorization: `Bearer ${rawApiKey}` } });
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(body.status).toBe("canceled");
    expect(state.emails[0].status).toBe("canceled");
    expect(state.email_events.some((e: any) => e.type === "canceled")).toBe(true);
  });

  it("returns 409 when canceling a non-scheduled/non-queued email", async () => {
    state.emails.push({ id: "66666666-6666-4666-8666-666666666667", teamId, domainId, from: "A <a@example.com>", to: ["b@example.com"], status: "sent", subject: "s", scheduledAt: null, createdAt: new Date(), lastError: null });
    const app = createApp(createMockDb(state), { send: bossSend } as unknown as PgBoss, provider);
    const res = await app.request("/emails/66666666-6666-4666-8666-666666666667/cancel", { method: "POST", headers: { Authorization: `Bearer ${rawApiKey}` } });
    expect(res.status).toBe(409);
  });

  it("allows same idempotency key after expired row is stale", async () => {
    state.idempotency_keys.push({ id: "old", teamId, key: "idem-exp", requestHash: "stale", responseStatus: 200, responseBody: { id: "old-email" }, expiresAt: new Date(Date.now() - 1000), createdAt: new Date(Date.now() - 86400000) });
    const app = createApp(createMockDb(state), { send: bossSend } as unknown as PgBoss, provider);
    const res = await app.request("/emails", {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: `Bearer ${rawApiKey}`, "Idempotency-Key": "idem-exp" },
      body: JSON.stringify({ from: "A <a@example.com>", to: ["b@example.com"], subject: "hi", text: "ok" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(typeof body.id).toBe("string");
    expect(body.id).not.toBe("old-email");
  });

  it("extends idempotency TTL to scheduled_at + 24h for future scheduled sends", async () => {
    const scheduledAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const app = createApp(createMockDb(state), { send: bossSend } as unknown as PgBoss, provider);
    const res = await app.request("/emails", {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: `Bearer ${rawApiKey}`, "Idempotency-Key": "idem-sched" },
      body: JSON.stringify({
        from: "A <a@example.com>",
        to: ["b@example.com"],
        subject: "future",
        text: "later",
        scheduled_at: scheduledAt.toISOString(),
      }),
    });
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(state.idempotency_keys).toHaveLength(1);
    const storedExpiry = state.idempotency_keys[0].expiresAt as Date;
    expect(storedExpiry.getTime()).toBe(scheduledAt.getTime() + IDEMPOTENCY_TTL_MS);

    expect(state.emails[0].messageId).toBe(`<${body.id}@example.com>`);

    const now = new Date("2026-12-30T10:00:00.000Z");
    expect(computeIdempotencyExpiresAt(null, now).getTime()).toBe(now.getTime() + IDEMPOTENCY_TTL_MS);
    const past = new Date("2026-12-20T10:00:00.000Z");
    expect(computeIdempotencyExpiresAt(past, now).getTime()).toBe(now.getTime() + IDEMPOTENCY_TTL_MS);
  });

  it("deduplicates repeated open pixel hits within 60 seconds", async () => {
    state.emails.push({ id: "44444444-4444-4444-8444-444444444444", teamId, domainId, from: "A <a@example.com>", to: ["b@example.com"], status: "sent", subject: "s", createdAt: new Date() });
    const app = createApp(createMockDb(state), { send: bossSend } as unknown as PgBoss, provider);
    const r1 = await app.request("/t/o/44444444-4444-4444-8444-444444444444.gif");
    const r2 = await app.request("/t/o/44444444-4444-4444-8444-444444444444");
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    const opens = state.email_events.filter((e: any) => e.type === "opened");
    expect(opens).toHaveLength(1);
  });

  it("returns permission, domain_id, and created_at from GET /api-keys", async () => {
    const app = createApp(createMockDb(state), { send: bossSend } as unknown as PgBoss, provider);
    const res = await app.request("/api-keys", { headers: { Authorization: `Bearer ${rawApiKey}` } });
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(body.data[0].permission).toBe("full");
    expect(body.data[0].domain_id).toBeNull();
    expect(typeof body.data[0].created_at).toBe("string");
  });
});

describe("rate limiting", () => {
  it("returns 429 with Retry-After when limit exceeded", async () => {
    const team = { id: "11111111-1111-4111-8111-111111111111" };
    const apiKey = { id: "22222222-2222-4222-8222-222222222222" };
    const windowSeconds = 60;
    const now = Date.now();
    const windowStart = new Date(Math.floor(now / (windowSeconds * 1000)) * windowSeconds * 1000);
    const db = {
      execute: vi.fn(async () => ({})),
      transaction: vi.fn(async (fn: any) =>
        fn({
          execute: vi.fn(async () => ({})),
          select: () => ({
            from: () => ({
              where: () => ({
                for: () => ({
                  limit: async () => [
                    {
                      apiKeyId: apiKey.id,
                      windowStart,
                      count: 2,
                      prevCount: 0,
                      updatedAt: new Date(),
                    },
                  ],
                }),
              }),
            }),
          }),
          update: () => ({ set: () => ({ where: async () => [] }) }),
        })),
    } as unknown as Database;
    const app = new Hono<AppEnv>();
    app.use("*", async (c, next) => {
      c.set("team", team as any);
      c.set("apiKey", apiKey as any);
      await next();
    });
    app.use("*", createRateLimitMiddleware(db, { enabled: true, limit: 2, windowSeconds }));
    app.get("/x", (c) => c.json({ ok: true }));
    const res = await app.request("/x");
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeTruthy();
    const body = await res.json() as any;
    expect(body.name).toBe("rate_limit_exceeded");
  });
});
