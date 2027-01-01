import crypto from "node:crypto";
import { type Database, getTableName, PgDialect } from "@dispatchr/db";
import { SmtpProvider } from "@dispatchr/providers";
import type PgBoss from "pg-boss";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { hashApiKey } from "../src/lib/keys.js";

const dialect = new PgDialect();

interface MemoryState {
  teams: Array<Record<string, unknown>>;
  api_keys: Array<Record<string, unknown>>;
  domains: Array<Record<string, unknown>>;
  suppressions: Array<Record<string, unknown>>;
  emails: Array<Record<string, unknown>>;
  email_events: Array<Record<string, unknown>>;
  idempotency_keys: Array<Record<string, unknown>>;
}

function compileWhere(whereClause: unknown): {
  sql: string;
  params: unknown[];
} {
  if (!whereClause) {
    return { sql: "", params: [] };
  }
  return dialect.sqlToQuery(whereClause as never);
}

function extractFilters(whereClause: unknown): Record<string, unknown> {
  const { sql, params } = compileWhere(whereClause);
  const filters: Record<string, unknown> = {};
  const regex = /"([a-z_]+)"\."([a-z_]+)"\s*=\s*\$(\d+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(sql)) !== null) {
    const col = match[2];
    const idx = Number(match[3]) - 1;
    if (col) {
      filters[col] = params[idx];
    }
  }
  return filters;
}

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
};

function matchesRow(
  row: Record<string, unknown>,
  filters: Record<string, unknown>,
): boolean {
  for (const [col, expected] of Object.entries(filters)) {
    const camel = SNAKE_TO_CAMEL[col] ?? col;
    const actual = col in row ? row[col] : row[camel];
    if (actual !== expected) {
      return false;
    }
  }
  return true;
}

function createMockDb(state: MemoryState): Database {
  const db: Record<string, unknown> = {
    execute: vi.fn(async () => ({ rows: [{ "?column?": 1 }] })),
    transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),
    select: (fields?: Record<string, unknown>) => {
      let tableName = "";
      let joinedTeam = false;
      let whereClause: unknown;
      let limitVal: number | undefined;
      let offsetVal = 0;

      const executeSelect = () => {
        if (fields && "count" in fields) {
          const rows = (
            state[tableName as keyof MemoryState] ?? []
          ).filter((r) => matchesRow(r, extractFilters(whereClause)));
          return [{ count: rows.length }];
        }

        const rows = [...(state[tableName as keyof MemoryState] ?? [])];
        const filters = extractFilters(whereClause);
        let filtered = rows.filter((r) => matchesRow(r, filters));

        if (joinedTeam && tableName === "api_keys") {
          filtered = filtered.flatMap((apiKeyRow) => {
            const team = state.teams.find((t) => t.id === apiKeyRow.teamId);
            return team ? [{ apiKey: apiKeyRow, team }] : [];
          });
        }

        if (offsetVal > 0) {
          filtered = filtered.slice(offsetVal);
        }
        if (limitVal !== undefined) {
          filtered = filtered.slice(0, limitVal);
        }
        return filtered;
      };

      const builder: Record<string, unknown> = {
        from: (table: unknown) => {
          tableName = getTableName(table as never);
          return builder;
        },
        innerJoin: () => {
          joinedTeam = true;
          return builder;
        },
        where: (clause: unknown) => {
          whereClause = clause;
          return builder;
        },
        orderBy: () => builder,
        limit: (n: number) => {
          limitVal = n;
          return builder;
        },
        offset: (n: number) => {
          offsetVal = n;
          return builder;
        },
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve(executeSelect()).then(resolve),
      };

      return builder;
    },
    insert: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof MemoryState;
      let payload: Record<string, unknown> = {};
      let conflictSet: Record<string, unknown> | null = null;

      const executeInsert = () => {
        const rows = state[tableName];
        if (conflictSet && tableName === "suppressions") {
          const existing = rows.find(
            (r) => r.teamId === payload.teamId && r.address === payload.address,
          );
          if (existing) {
            Object.assign(existing, conflictSet);
            return [existing];
          }
        }

        const now = new Date();
        const row: Record<string, unknown> = {
          id: crypto.randomUUID(),
          createdAt: now,
          trackOpens: false,
          trackClicks: false,
          dkimTokens: [],
          lastUsedAt: null,
          verifiedAt: null,
          domainId: null,
          ...payload,
        };
        rows.push(row);
        return [row];
      };

      const builder: Record<string, unknown> = {
        values: (val: Record<string, unknown>) => {
          payload = val;
          return builder;
        },
        onConflictDoUpdate: (opts: { set: Record<string, unknown> }) => {
          conflictSet = opts.set;
          return builder;
        },
        returning: () => Promise.resolve(executeInsert()),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve(executeInsert()).then(resolve),
      };
      return builder;
    },
    update: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof MemoryState;
      let updates: Record<string, unknown> = {};
      let whereClause: unknown;

      const executeUpdate = () => {
        const filters = extractFilters(whereClause);
        const updated: Array<Record<string, unknown>> = [];
        for (const row of state[tableName]) {
          if (matchesRow(row, filters)) {
            Object.assign(row, updates);
            updated.push(row);
          }
        }
        return updated;
      };

      const builder: Record<string, unknown> = {
        set: (val: Record<string, unknown>) => {
          updates = val;
          return builder;
        },
        where: (clause: unknown) => {
          whereClause = clause;
          return builder;
        },
        then: (
          resolve: (val: unknown) => unknown,
          reject?: (err: unknown) => unknown,
        ) => Promise.resolve(executeUpdate()).then(resolve, reject),
        catch: (reject: (err: unknown) => unknown) =>
          Promise.resolve(executeUpdate()).catch(reject),
      };
      return builder;
    },
    delete: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof MemoryState;
      let whereClause: unknown;

      const executeDelete = () => {
        const filters = extractFilters(whereClause);
        const rows = state[tableName];
        const removed: Array<Record<string, unknown>> = [];
        for (let i = rows.length - 1; i >= 0; i--) {
          const row = rows[i];
          if (row && matchesRow(row, filters)) {
            removed.push(row);
            rows.splice(i, 1);
          }
        }
        return removed;
      };

      const builder: Record<string, unknown> = {
        where: (clause: unknown) => {
          whereClause = clause;
          return builder;
        },
        returning: () => Promise.resolve(executeDelete()),
        then: (resolve: (val: unknown) => unknown) =>
          Promise.resolve(executeDelete()).then(resolve),
      };
      return builder;
    },
  };

  return db as unknown as Database;
}

describe("API permissions and management endpoints", () => {
  const teamId = "11111111-1111-4111-8111-111111111111";
  const fullToken = "re_fullkey11111111111111111111111111111111111";
  const sendingToken = "re_sendkey22222222222222222222222222222222222";
  const domainId = "22222222-2222-4222-8222-222222222222";
  const emailId = "33333333-3333-4333-8333-333333333333";

  let state: MemoryState;
  let bossSendMock: ReturnType<typeof vi.fn>;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    delete process.env.ALLOW_UNVERIFIED_DOMAINS;

    state = {
      teams: [{ id: teamId, name: "Acme", slug: "acme", createdAt: new Date() }],
      api_keys: [
        {
          id: "aaaa1111-1111-4111-8111-111111111111",
          teamId,
          name: "Full Key",
          keyHash: hashApiKey(fullToken),
          prefix: fullToken.slice(0, 8),
          permission: "full",
          domainId: null,
          lastUsedAt: null,
          createdAt: new Date(),
        },
        {
          id: "bbbb2222-2222-4222-8222-222222222222",
          teamId,
          name: "Sending Key",
          keyHash: hashApiKey(sendingToken),
          prefix: sendingToken.slice(0, 8),
          permission: "sending",
          domainId: null,
          lastUsedAt: null,
          createdAt: new Date(),
        },
      ],
      domains: [
        {
          id: domainId,
          teamId,
          name: "verified.example.com",
          status: "verified",
          dkimTokens: [],
          region: "us-east-1",
          trackOpens: false,
          trackClicks: false,
          verifiedAt: new Date(),
          createdAt: new Date(),
        },
      ],
      suppressions: [],
      emails: [
        {
          id: emailId,
          teamId,
          domainId,
          from: "hello@verified.example.com",
          to: ["user@example.org"],
          cc: null,
          bcc: null,
          replyTo: null,
          subject: "Seeded",
          html: "<p>Hi</p>",
          text: null,
          headers: null,
          tags: null,
          attachments: null,
          status: "queued",
          providerId: null,
          scheduledAt: null,
          lastError: null,
          createdAt: new Date(),
        },
      ],
      email_events: [
        {
          id: "44444444-4444-4444-8444-444444444444",
          emailId,
          type: "queued",
          recipient: "user@example.org",
          payload: {},
          createdAt: new Date(),
        },
      ],
      idempotency_keys: [],
    };

    bossSendMock = vi.fn(async () => "job-1");
    const mockBoss = { send: bossSendMock } as unknown as PgBoss;
    app = createApp(createMockDb(state), mockBoss, new SmtpProvider());
  });

  it("rejects requests without valid Bearer re_ API key", async () => {
    const missing = await app.request("/emails", { method: "POST" });
    expect(missing.status).toBe(401);

    const invalid = await app.request("/api-keys", {
      headers: { Authorization: "Bearer invalid_key" },
    });
    expect(invalid.status).toBe(401);
  });

  it("allows a 'sending' key ONLY on POST /emails and GET /emails/:id and rejects all other routes with 403", async () => {
    const authHeaders = {
      Authorization: `Bearer ${sendingToken}`,
      "Content-Type": "application/json",
    };

    const postEmail = await app.request("/emails", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        from: "hello@verified.example.com",
        to: "user@example.org",
        subject: "Allowed",
        text: "Hello",
      }),
    });
    expect(postEmail.status).toBe(200);
    expect(bossSendMock).toHaveBeenCalledTimes(1);

    const getEmailById = await app.request(`/emails/${emailId}`, {
      headers: { Authorization: `Bearer ${sendingToken}` },
    });
    expect(getEmailById.status).toBe(200);

    const blockedRoutes: Array<{ method: string; path: string; body?: string }> =
      [
        { method: "GET", path: "/emails" },
        { method: "GET", path: "/api-keys" },
        {
          method: "POST",
          path: "/api-keys",
          body: JSON.stringify({ name: "New", permission: "full" }),
        },
        {
          method: "DELETE",
          path: "/api-keys/aaaa1111-1111-4111-8111-111111111111",
        },
        { method: "GET", path: "/suppressions" },
        {
          method: "POST",
          path: "/suppressions",
          body: JSON.stringify({ address: "a@b.com", reason: "bounce" }),
        },
        { method: "DELETE", path: "/suppressions/a@b.com" },
        { method: "GET", path: "/domains" },
        {
          method: "POST",
          path: "/domains",
          body: JSON.stringify({ name: "new.example.com" }),
        },
        { method: "DELETE", path: `/domains/${domainId}` },
      ];

    for (const route of blockedRoutes) {
      const res = await app.request(route.path, {
        method: route.method,
        headers: authHeaders,
        ...(route.body ? { body: route.body } : {}),
      });
      expect(res.status, `${route.method} ${route.path}`).toBe(403);
      const body = (await res.json()) as { name: string };
      expect(body.name).toBe("restricted_api_key");
    }
  });

  it("creates, lists (prefix/name/last_used_at only), and deletes API keys with a full key", async () => {
    const createRes = await app.request("/api-keys", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${fullToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "CI Key",
        permission: "sending",
        domain_id: domainId,
      }),
    });

    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      id: string;
      token: string;
      prefix: string;
      permission: string;
      domain_id: string;
    };
    expect(created.token).toMatch(/^re_[0-9A-Za-z]{43}$/);
    expect(created.prefix).toBe(created.token.slice(0, 8));
    expect(created.permission).toBe("sending");
    expect(created.domain_id).toBe(domainId);

    const listRes = await app.request("/api-keys", {
      headers: { Authorization: `Bearer ${fullToken}` },
    });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      data: Array<Record<string, unknown>>;
    };
    expect(listBody.data.length).toBe(3);

    const ciItem = listBody.data.find((k) => k.id === created.id);
    expect(ciItem).toEqual({
      id: created.id,
      prefix: created.prefix,
      name: "CI Key",
      permission: "sending",
      domain_id: domainId,
      last_used_at: null,
      created_at: created.created_at,
    });
    expect(ciItem).not.toHaveProperty("keyHash");
    expect(ciItem).not.toHaveProperty("token");

    const delRes = await app.request(`/api-keys/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${fullToken}` },
    });
    expect(delRes.status).toBe(200);
  });

  it("manages domains under SMTP mode (verified immediately with informational DNS records) and enforces registered from-domains", async () => {
    const unverifiedSend = await app.request("/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${fullToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "sender@unregistered.example.com",
        to: "user@example.org",
        subject: "Blocked",
        text: "Should fail",
      }),
    });
    expect(unverifiedSend.status).toBe(403);

    const prevAllow = process.env.ALLOW_UNVERIFIED_DOMAINS;
    try {
      delete process.env.ALLOW_UNVERIFIED_DOMAINS;
      const pendingDomain = await app.request("/domains", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${fullToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "pending.acme.io" }),
      });
      expect(pendingDomain.status).toBe(201);
      const pendingBody = (await pendingDomain.json()) as {
        id: string;
        status: string;
        verification_token: string | null;
      };
      expect(pendingBody.status).toBe("pending");
      expect(pendingBody.verification_token).toMatch(/^dispatchr-verify=/);

      process.env.ALLOW_UNVERIFIED_DOMAINS = "true";
      const createDomain = await app.request("/domains", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${fullToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "mail.acme.io" }),
      });
      expect(createDomain.status).toBe(201);
      const domainBody = (await createDomain.json()) as {
        id: string;
        status: string;
        records: Array<{ record: string }>;
      };
      expect(domainBody.status).toBe("verified");
      expect(domainBody.records.map((r) => r.record)).toEqual([
        "DKIM",
        "SPF",
        "DMARC",
      ]);

      const allowedSend = await app.request("/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${fullToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Team <no-reply@mail.acme.io>",
          to: "user@example.org",
          subject: "Allowed now",
          text: "Works!",
        }),
      });
      expect(allowedSend.status).toBe(200);

      const delDomain = await app.request(`/domains/${domainBody.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${fullToken}` },
      });
      expect(delDomain.status).toBe(200);
    } finally {
      if (prevAllow === undefined) {
        delete process.env.ALLOW_UNVERIFIED_DOMAINS;
      } else {
        process.env.ALLOW_UNVERIFIED_DOMAINS = prevAllow;
      }
    }
  });

  it("creates, lists, and deletes suppressions", async () => {
    const postRes = await app.request("/suppressions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${fullToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        address: "Bounced@Example.ORG",
        reason: "hard_bounce",
      }),
    });
    expect(postRes.status).toBe(201);

    const listRes = await app.request("/suppressions", {
      headers: { Authorization: `Bearer ${fullToken}` },
    });
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      data: Array<{ address: string; reason: string }>;
    };
    expect(listBody.data).toHaveLength(1);
    expect(listBody.data[0]?.address).toBe("bounced@example.org");
    expect(listBody.data[0]?.reason).toBe("hard_bounce");

    const delRes = await app.request("/suppressions/bounced@example.org", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${fullToken}` },
    });
    expect(delRes.status).toBe(200);
  });
});
