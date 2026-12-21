import crypto from "node:crypto";
import { type Database, getTableName, PgDialect } from "@dispatchr/db";
import { SmtpProvider } from "@dispatchr/providers";
import type PgBoss from "pg-boss";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { hashApiKey } from "../src/lib/keys.js";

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
};

type Operator = "=" | ">" | "<=";
interface Filter {
  op: Operator;
  value: unknown;
}

interface State {
  teams: Record<string, unknown>[];
  api_keys: Record<string, unknown>[];
  domains: Record<string, unknown>[];
  emails: Record<string, unknown>[];
  email_events: Record<string, unknown>[];
  idempotency_keys: Record<string, unknown>[];
}

function extractFilters(whereClause: unknown): Record<string, Filter> {
  if (!whereClause) {
    return {};
  }

  const { sql, params } = dialect.sqlToQuery(whereClause as never);
  const regex = /"([a-z_]+)"\."([a-z_]+)"\s*(=|>|<=)\s*\$(\d+)/g;
  const filters: Record<string, Filter> = {};
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sql)) !== null) {
    const col = match[2];
    const op = match[3] as Operator;
    const index = Number(match[4]) - 1;
    if (col) {
      filters[col] = { op, value: params[index] };
    }
  }

  return filters;
}

function matchesRow(row: Record<string, unknown>, filters: Record<string, Filter>) {
  for (const [col, filter] of Object.entries(filters)) {
    const camel = SNAKE_TO_CAMEL[col] ?? col;
    const actual = col in row ? row[col] : row[camel];

    if (filter.op === "=" && actual !== filter.value) {
      return false;
    }

    const left =
      actual instanceof Date
        ? actual.getTime()
        : typeof actual === "string" && !Number.isNaN(Date.parse(actual))
          ? Date.parse(actual)
          : actual;
    const right =
      filter.value instanceof Date
        ? filter.value.getTime()
        : typeof filter.value === "string" && !Number.isNaN(Date.parse(filter.value))
          ? Date.parse(filter.value)
          : filter.value;

    if (filter.op === ">" && !(left > right)) {
      return false;
    }
    if (filter.op === "<=" && !(left <= right)) {
      return false;
    }
  }

  return true;
}

function createMockDb(state: State): Database {
  const db: Record<string, unknown> = {
    execute: vi.fn(async () => ({ rows: [{ "?column?": 1 }] })),
    transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),

    select: (fields?: Record<string, unknown>) => {
      let tableName = "";
      let joinedTeam = false;
      let whereClause: unknown;
      let limitValue: number | undefined;
      let offsetValue = 0;

      const executeSelect = () => {
        const rows = [...(state[tableName as keyof State] ?? [])];
        let filtered = rows.filter((row) =>
          matchesRow(row, extractFilters(whereClause)),
        );

        if (joinedTeam && tableName === "api_keys") {
          filtered = filtered.flatMap((apiKey) => {
            const team = state.teams.find((t) => t.id === apiKey.teamId);
            return team ? [{ apiKey, team }] : [];
          });
        }

        if (offsetValue > 0) {
          filtered = filtered.slice(offsetValue);
        }
        if (limitValue !== undefined) {
          filtered = filtered.slice(0, limitValue);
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
        limit: (value: number) => {
          limitValue = value;
          return builder;
        },
        offset: (value: number) => {
          offsetValue = value;
          return builder;
        },
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve(executeSelect()).then(resolve),
      };

      void fields;
      return builder;
    },

    insert: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof State;
      let payload: Record<string, unknown> = {};
      let ignoreConflict = false;

      const executeInsert = () => {
        const rows = state[tableName];

        if (
          tableName === "idempotency_keys" &&
          ignoreConflict &&
          rows.some(
            (row) =>
              row.teamId === payload.teamId && row.key === payload.key,
          )
        ) {
          return [];
        }

        const row: Record<string, unknown> = {
          id: crypto.randomUUID(),
          createdAt: new Date(),
          ...payload,
        };
        rows.push(row);
        return [row];
      };

      const builder: Record<string, unknown> = {
        values: (value: Record<string, unknown>) => {
          payload = value;
          return builder;
        },
        onConflictDoNothing: () => {
          ignoreConflict = true;
          return builder;
        },
        returning: () => Promise.resolve(executeInsert()),
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve(executeInsert()).then(resolve),
      };

      return builder;
    },

    update: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof State;
      let updates: Record<string, unknown> = {};
      let whereClause: unknown;

      const executeUpdate = () => {
        const updated: Record<string, unknown>[] = [];
        for (const row of state[tableName]) {
          if (matchesRow(row, extractFilters(whereClause))) {
            Object.assign(row, updates);
            updated.push(row);
          }
        }
        return updated;
      };

      const builder: Record<string, unknown> = {
        set: (value: Record<string, unknown>) => {
          updates = value;
          return builder;
        },
        where: (clause: unknown) => {
          whereClause = clause;
          return builder;
        },
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve(executeUpdate()).then(resolve),
      };

      return builder;
    },

    delete: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof State;
      let whereClause: unknown;

      const executeDelete = () => {
        const removed: Record<string, unknown>[] = [];
        for (let i = state[tableName].length - 1; i >= 0; i--) {
          const row = state[tableName][i];
          if (row && matchesRow(row, extractFilters(whereClause))) {
            removed.push(row);
            state[tableName].splice(i, 1);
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
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve(executeDelete()).then(resolve),
      };

      return builder;
    },
  };

  return db as unknown as Database;
}

describe("API fixes: idempotency, enqueue failure, domain checks, and domain detail", () => {
  const teamId = "11111111-1111-4111-8111-111111111111";
  const keyId = "aaaa1111-1111-4111-8111-111111111111";
  const domainId = "22222222-2222-4222-8222-222222222222";
  const fullToken = "re_fullkey11111111111111111111111111111111111";

  let state: State;
  let bossSendMock: ReturnType<typeof vi.fn>;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    delete process.env.ALLOW_UNVERIFIED_DOMAINS;

    state = {
      teams: [
        {
          id: teamId,
          name: "Acme",
          slug: "acme",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      api_keys: [
        {
          id: keyId,
          teamId,
          name: "Full Key",
          keyHash: hashApiKey(fullToken),
          prefix: fullToken.slice(0, 8),
          permission: "full",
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
      emails: [],
      email_events: [],
      idempotency_keys: [],
    };

    bossSendMock = vi.fn(async () => "job-1");
    const boss = { send: bossSendMock } as unknown as PgBoss;
    app = createApp(createMockDb(state), boss, new SmtpProvider());
  });

  function sendEmail(
    overrides: Record<string, unknown> = {},
    idempotencyKey?: string,
  ) {
    return app.request("/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${fullToken}`,
        "Content-Type": "application/json",
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: "hello@verified.example.com",
        to: "user@example.org",
        subject: "Hello",
        text: "Hi",
        ...overrides,
      }),
    });
  }

  it("replays the same email id and enqueues once for a repeated Idempotency-Key", async () => {
    const first = await sendEmail({}, "idem-1");
    const second = await sendEmail({}, "idem-1");

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const firstBody = (await first.json()) as { id: string };
    const secondBody = (await second.json()) as { id: string };
    expect(secondBody.id).toBe(firstBody.id);

    expect(bossSendMock).toHaveBeenCalledTimes(1);
    expect(state.emails).toHaveLength(1);
    expect(state.idempotency_keys).toHaveLength(1);
  });

  it("rejects a reused Idempotency-Key with a different payload", async () => {
    const first = await sendEmail({}, "idem-2");
    const second = await sendEmail({ subject: "Different" }, "idem-2");

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(((await second.json()) as { name: string }).name).toBe(
      "invalid_idempotency_key",
    );
    expect(bossSendMock).toHaveBeenCalledTimes(1);
    expect(state.emails).toHaveLength(1);
  });

  it("marks the email failed and clears idempotency when enqueue fails", async () => {
    bossSendMock.mockRejectedValueOnce(new Error("pg-boss down"));

    const failed = await sendEmail({}, "idem-3");
    expect(failed.status).toBe(500);

    expect(state.emails).toHaveLength(1);
    expect(state.emails[0]?.status).toBe("failed");
    expect(String(state.emails[0]?.lastError)).toContain("pg-boss down");
    expect(state.email_events.at(-1)?.type).toBe("failed");
    expect(state.idempotency_keys).toHaveLength(0);

    bossSendMock.mockResolvedValue("job-2");
    const retried = await sendEmail({}, "idem-3");
    expect(retried.status).toBe(200);
    expect(bossSendMock).toHaveBeenCalledTimes(2);
    expect(state.emails).toHaveLength(2);
  });

  it("still requires a registered from-domain when ALLOW_UNVERIFIED_DOMAINS=true", async () => {
    process.env.ALLOW_UNVERIFIED_DOMAINS = "true";

    const response = await sendEmail({
      from: "sender@unregistered.test",
    });

    expect(response.status).toBe(403);
    expect(bossSendMock).not.toHaveBeenCalled();
  });

  it("returns a single domain by id and 404s for an unknown id", async () => {
    const found = await app.request(`/domains/${domainId}`, {
      headers: { Authorization: `Bearer ${fullToken}` },
    });
    expect(found.status).toBe(200);
    expect(((await found.json()) as { name: string }).name).toBe(
      "verified.example.com",
    );

    const missing = await app.request(
      "/domains/99999999-9999-4999-8999-999999999999",
      { headers: { Authorization: `Bearer ${fullToken}` } },
    );
    expect(missing.status).toBe(404);
  });
});
