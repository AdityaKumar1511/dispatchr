import {
  and,
  type Database,
  desc,
  domains,
  eq,
  apiKeys,
} from "@dispatchr/db";
import { Hono } from "hono";
import { z } from "zod";
import { jsonError } from "../lib/errors.js";
import { generateApiKey } from "../lib/keys.js";
import type { AppEnv } from "../types.js";

const uuidSchema = z.string().uuid();

const createApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "API key name is required.")
    .max(128, "API key name cannot exceed 128 characters."),
  permission: z.enum(["full", "sending"]).default("full"),
  domain_id: z.string().uuid("domain_id must be a valid UUID.").optional(),
});

export function createApiKeysRouter(db: Database) {
  const router = new Hono<AppEnv>();

  router.post("/", async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return jsonError(
        c,
        400,
        "validation_error",
        "Request body must be valid JSON.",
      );
    }

    const parsed = createApiKeySchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const fieldPath = firstIssue?.path.length
        ? `${firstIssue.path.join(".")}: `
        : "";
      return jsonError(
        c,
        422,
        "validation_error",
        `${fieldPath}${firstIssue?.message ?? "Invalid request payload."}`,
      );
    }

    const team = c.get("team");
    const { name, permission, domain_id } = parsed.data;

    if (domain_id) {
      const [domain] = await db
        .select({ id: domains.id })
        .from(domains)
        .where(and(eq(domains.id, domain_id), eq(domains.teamId, team.id)))
        .limit(1);

      if (!domain) {
        return jsonError(
          c,
          404,
          "not_found",
          "The specified domain_id does not exist for your team.",
        );
      }
    }

    const { plaintext, keyHash, prefix } = generateApiKey();

    const [created] = await db
      .insert(apiKeys)
      .values({
        teamId: team.id,
        name,
        keyHash,
        prefix,
        permission,
        domainId: domain_id ?? null,
      })
      .returning({
        id: apiKeys.id,
        name: apiKeys.name,
        prefix: apiKeys.prefix,
        permission: apiKeys.permission,
        domainId: apiKeys.domainId,
        createdAt: apiKeys.createdAt,
      });

    if (!created) {
      return jsonError(
        c,
        500,
        "application_error",
        "Failed to create API key.",
      );
    }

    return c.json(
      {
        id: created.id,
        name: created.name,
        prefix: created.prefix,
        permission: created.permission,
        domain_id: created.domainId,
        token: plaintext,
        created_at: created.createdAt.toISOString(),
      },
      201,
    );
  });

  router.get("/", async (c) => {
    const team = c.get("team");

    const rows = await db
      .select({
        id: apiKeys.id,
        name: apiKeys.name,
        prefix: apiKeys.prefix,
        permission: apiKeys.permission,
        domainId: apiKeys.domainId,
        lastUsedAt: apiKeys.lastUsedAt,
        createdAt: apiKeys.createdAt,
      })
      .from(apiKeys)
      .where(eq(apiKeys.teamId, team.id))
      .orderBy(desc(apiKeys.createdAt));

    return c.json({
      object: "list",
      data: rows.map((row) => ({
        id: row.id,
        prefix: row.prefix,
        name: row.name,
        permission: row.permission,
        domain_id: row.domainId,
        last_used_at: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
        created_at: row.createdAt.toISOString(),
      })),
    });
  });

  router.delete("/:id", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "API key not found.");
    }

    const team = c.get("team");

    const deleted = await db
      .delete(apiKeys)
      .where(and(eq(apiKeys.id, id), eq(apiKeys.teamId, team.id)))
      .returning({ id: apiKeys.id });

    if (deleted.length === 0) {
      return jsonError(c, 404, "not_found", "API key not found.");
    }

    return c.json({
      object: "api_key",
      id,
      deleted: true,
    });
  });

  return router;
}
