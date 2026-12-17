import {
  and,
  type Database,
  desc,
  eq,
  suppressions,
} from "@dispatchr/db";
import { Hono } from "hono";
import { z } from "zod";
import { jsonError } from "../lib/errors.js";
import type { AppEnv } from "../types.js";

const createSuppressionSchema = z.object({
  address: z
    .string()
    .trim()
    .toLowerCase()
    .email("address must be a valid email address."),
  reason: z
    .string()
    .trim()
    .min(1, "reason is required.")
    .max(255, "reason cannot exceed 255 characters."),
});

const addressParamSchema = z.string().trim().toLowerCase().email();

export function createSuppressionsRouter(db: Database) {
  const router = new Hono<AppEnv>();

  router.get("/", async (c) => {
    const team = c.get("team");

    const rows = await db
      .select()
      .from(suppressions)
      .where(eq(suppressions.teamId, team.id))
      .orderBy(desc(suppressions.createdAt));

    return c.json({
      object: "list",
      data: rows.map((row) => ({
        id: row.id,
        address: row.address,
        reason: row.reason,
        created_at: row.createdAt.toISOString(),
      })),
    });
  });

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

    const parsed = createSuppressionSchema.safeParse(rawBody);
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
    const { address, reason } = parsed.data;

    const [record] = await db
      .insert(suppressions)
      .values({
        teamId: team.id,
        address,
        reason,
      })
      .onConflictDoUpdate({
        target: [suppressions.teamId, suppressions.address],
        set: { reason },
      })
      .returning();

    if (!record) {
      return jsonError(
        c,
        500,
        "application_error",
        "Failed to save suppression.",
      );
    }

    return c.json(
      {
        id: record.id,
        address: record.address,
        reason: record.reason,
        created_at: record.createdAt.toISOString(),
      },
      201,
    );
  });

  router.delete("/:address", async (c) => {
    const rawAddress = decodeURIComponent(c.req.param("address"));
    const parsedAddress = addressParamSchema.safeParse(rawAddress);

    if (!parsedAddress.success) {
      return jsonError(
        c,
        422,
        "validation_error",
        "Invalid email address parameter.",
      );
    }

    const team = c.get("team");
    const address = parsedAddress.data;

    const deleted = await db
      .delete(suppressions)
      .where(
        and(
          eq(suppressions.teamId, team.id),
          eq(suppressions.address, address),
        ),
      )
      .returning({ id: suppressions.id, address: suppressions.address });

    if (deleted.length === 0) {
      return jsonError(c, 404, "not_found", "Suppression not found.");
    }

    return c.json({
      object: "suppression",
      address,
      deleted: true,
    });
  });

  return router;
}
