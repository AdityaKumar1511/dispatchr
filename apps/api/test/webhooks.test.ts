import crypto from "node:crypto";
import { type Database, getTableName, PgDialect } from "@dispatchr/db";
import { SmtpProvider } from "@dispatchr/providers";
import type PgBoss from "pg-boss";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { hashApiKey } from "../src/lib/keys.js";

const dialect = new PgDialect();

const SNAKE_TO_CAMEL: Record<string, string> = {
  team_id: "teamId",
  key_hash: "keyHash",
  last_used_at: "lastUsedAt",
  created_at: "createdAt",
  updated_at: "updatedAt",
  endpoint_id: "endpointId",
  event_type: "eventType",
  response_code: "responseCode",
  response_body: "responseBody",
  next_retry_at: "nextRetryAt",
  delivered_at: "deliveredAt",
  last_error: "lastError",
};

interface Filter {
  op: "=" | ">" | "<=";
  value: unknown;
}

interface State {
  teams: Record<string, unknown>[];
  api_keys: Record<string, unknown>[];
  webhook_endpoints: Record<string, unknown>[];
  webhook_deliveries: Record<string, unknown>[];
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
    const op = match[3] as Filter["op"];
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

    select: () => {
      let tableName = "";
      let joinedTeam = false;
      let whereClause: unknown;
      let limitValue: number | undefined;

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

        return limitValue === undefined
          ? filtered
          : filtered.slice(0, limitValue);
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
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve(executeSelect()).then(resolve),
      };

      return builder;
    },

    insert: (table: unknown) => {
      const tableName = getTableName(table as never) as keyof State;
      let payload: Record<string, unknown> = {};

      const executeInsert = () => {
        const row: Record<string, unknown> = {
          id: crypto.randomUUID(),
          createdAt: new Date(),
          updatedAt: new Date(),
          ...payload,
        };
        state[tableName].push(row);
        return [row];
      };

      const builder: Record<string, unknown> = {
        values: (value: Record<string, unknown>) => {
          payload = value;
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
        returning: () => Promise.resolve(executeUpdate()),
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

describe("API webhook endpoints", () => {
  const teamId = "11111111-1111-4111-8111-111111111111";
  const fullToken = "re_fullkey11111111111111111111111111111111111";
  const sendingToken = "re_sendingkey11111111111111111111111111111111";
  const webhookUrl = "http://127.0.0.1:4000/webhooks/dispatchr";

  let state: State;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    process.env.ALLOW_PRIVATE_WEBHOOKS = "true";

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
          id: "bbbb1111-1111-4111-8111-111111111111",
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
      webhook_endpoints: [],
      webhook_deliveries: [],
    };

    const boss = { send: vi.fn(async () => "job-1") } as unknown as PgBoss;
    app = createApp(createMockDb(state), boss, new SmtpProvider());
  });

  afterEach(() => {
    delete process.env.ALLOW_PRIVATE_WEBHOOKS;
  });

  function request(
    path: string,
    options: {
      method?: string;
      token?: string;
      body?: Record<string, unknown>;
    } = {},
  ) {
    return app.request(path, {
      method: options.method ?? "GET",
      headers: {
        Authorization: `Bearer ${options.token ?? fullToken}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
  }

  it("creates, lists, updates, rotates, and deletes an endpoint", async () => {
    const createdRes = await request("/webhooks", {
      method: "POST",
      body: {
        url: webhookUrl,
        events: ["email.sent", "email.failed"],
        active: true,
      },
    });
    expect(createdRes.status).toBe(200);

    const created = (await createdRes.json()) as {
      id: string;
      url: string;
      events: string[];
      active: boolean;
      secret: string;
    };
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(created.url).toBe(webhookUrl);
    expect(created.events).toEqual(["email.sent", "email.failed"]);
    expect(created.active).toBe(true);
    expect(created.secret).toMatch(/^whsec_[A-Za-z0-9_-]+$/);
    expect(state.webhook_endpoints[0]?.secret).toBe(created.secret);

    const listRes = await request("/webhooks");
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.text()) as string;
    expect(listBody).toContain(created.id);
    expect(listBody).not.toContain(created.secret);

    const detailRes = await request(`/webhooks/${created.id}`);
    expect(detailRes.status).toBe(200);
    const detailText = await detailRes.text();
    expect(detailText).toContain(webhookUrl);
    expect(detailText).not.toContain(created.secret);

    const patchRes = await request(`/webhooks/${created.id}`, {
      method: "PATCH",
      body: { active: false, events: ["email.bounced"] },
    });
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()) as {
      active: boolean;
      events: string[];
      secret?: string;
    };
    expect(patched.active).toBe(false);
    expect(patched.events).toEqual(["email.bounced"]);
    expect(patched.secret).toBeUndefined();

    const rotateRes = await request(`/webhooks/${created.id}/rotate-secret`, {
      method: "POST",
    });
    expect(rotateRes.status).toBe(200);
    const rotated = (await rotateRes.json()) as { secret: string };
    expect(rotated.secret).toMatch(/^whsec_[A-Za-z0-9_-]+$/);
    expect(rotated.secret).not.toBe(created.secret);
    expect(state.webhook_endpoints[0]?.secret).toBe(rotated.secret);

    const deleteRes = await request(`/webhooks/${created.id}`, {
      method: "DELETE",
    });
    expect(deleteRes.status).toBe(200);
    expect(state.webhook_endpoints).toHaveLength(0);
  });

  it("rejects a sending-only key", async () => {
    const response = await request("/webhooks", {
      method: "POST",
      token: sendingToken,
      body: { url: webhookUrl, events: ["email.sent"] },
    });

    expect(response.status).toBe(403);
    expect(((await response.json()) as { name: string }).name).toBe(
      "restricted_api_key",
    );
    expect(state.webhook_endpoints).toHaveLength(0);
  });

  it("rejects unsupported events", async () => {
    const response = await request("/webhooks", {
      method: "POST",
      body: { url: webhookUrl, events: ["email.complained"] },
    });

    expect(response.status).toBe(422);
    expect(state.webhook_endpoints).toHaveLength(0);
  });

  it("blocks private URLs unless ALLOW_PRIVATE_WEBHOOKS is true", async () => {
    process.env.ALLOW_PRIVATE_WEBHOOKS = "false";

    const response = await request("/webhooks", {
      method: "POST",
      body: { url: webhookUrl, events: ["email.sent"] },
    });

    expect(response.status).toBe(403);
    expect(state.webhook_endpoints).toHaveLength(0);
  });
});
