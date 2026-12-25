import crypto from "node:crypto";
import { resolveTxt } from "node:dns/promises";
import {
  and,
  type Database,
  desc,
  domains,
  eq,
} from "@dispatchr/db";
import type { DnsRecord, DomainStatus, EmailProvider } from "@dispatchr/providers";
import { Hono } from "hono";
import { z } from "zod";
import { jsonError } from "../lib/errors.js";
import type { AppEnv } from "../types.js";

const uuidSchema = z.string().uuid();

const DOMAIN_REGEX =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

const createDomainSchema = z.object({
  name: z
    .string()
    .trim()
    .toLowerCase()
    .regex(DOMAIN_REGEX, "name must be a valid domain (e.g. mail.example.com)."),
  region: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .default("smtp"),
});

const patchDomainSchema = z
  .object({
    track_opens: z.boolean().optional(),
    track_clicks: z.boolean().optional(),
  })
  .refine((v) => v.track_opens !== undefined || v.track_clicks !== undefined, {
    message: "At least one of track_opens or track_clicks must be provided.",
  });

export interface DomainDnsRecordView {
  record: "DKIM" | "SPF" | "DMARC";
  type: "CNAME" | "TXT" | "MX";
  name: string;
  value: string;
  ttl: string;
  status: DomainStatus;
  informational?: boolean;
}

export function buildDomainDnsRecords(
  domainName: string,
  status: DomainStatus,
  dkimTokens: string[],
  providerRecords: DnsRecord[],
  providerName: string,
): DomainDnsRecordView[] {
  const isSmtp = providerName === "smtp";
  const records: DomainDnsRecordView[] = [];

  if (providerRecords.length > 0) {
    for (const rec of providerRecords) {
      records.push({
        record: "DKIM",
        type: rec.type,
        name: rec.name,
        value: rec.value,
        ttl: rec.ttl ?? "Auto",
        status,
      });
    }
  } else if (dkimTokens.length > 0) {
    for (const token of dkimTokens) {
      records.push({
        record: "DKIM",
        type: "CNAME",
        name: `${token}._domainkey.${domainName}`,
        value: `${token}._domainkey.${domainName}`,
        ttl: "Auto",
        status,
      });
    }
  } else {
    records.push({
      record: "DKIM",
      type: "TXT",
      name: `dispatchr._domainkey.${domainName}`,
      value: "v=DKIM1; k=rsa; p=<managed-by-smtp-relay>",
      ttl: "Auto",
      status,
      informational: isSmtp,
    });
  }

  records.push(
    {
      record: "SPF",
      type: "TXT",
      name: domainName,
      value: "v=spf1 a mx ~all",
      ttl: "Auto",
      status,
      ...(isSmtp ? { informational: true } : {}),
    },
    {
      record: "DMARC",
      type: "TXT",
      name: `_dmarc.${domainName}`,
      value: `v=DMARC1; p=none; rua=mailto:dmarc@${domainName}`,
      ttl: "Auto",
      status,
      ...(isSmtp ? { informational: true } : {}),
    },
  );

  return records;
}

function formatDomainResponse(
  row: typeof domains.$inferSelect,
  providerRecords: DnsRecord[],
  providerName: string,
) {
  return {
    object: "domain" as const,
    id: row.id,
    name: row.name,
    status: row.status,
    region: row.region,
    track_opens: row.trackOpens,
    track_clicks: row.trackClicks,
    dkim_tokens: row.dkimTokens,
    verification_token: row.verificationToken,
    records: buildDomainDnsRecords(
      row.name,
      row.status,
      row.dkimTokens,
      providerRecords,
      providerName,
    ),
    verified_at: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    created_at: row.createdAt.toISOString(),
  };
}

export function createDomainsRouter(db: Database, provider: EmailProvider) {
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

    const parsed = createDomainSchema.safeParse(rawBody);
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
    const { name, region } = parsed.data;

    const [existing] = await db
      .select({ id: domains.id })
      .from(domains)
      .where(and(eq(domains.teamId, team.id), eq(domains.name, name)))
      .limit(1);

    if (existing) {
      return jsonError(
        c,
        409,
        "validation_error",
        `Domain "${name}" is already registered for your team.`,
      );
    }

    const providerRecords = await provider.createDomain(name);
    const allowUnverified = process.env.ALLOW_UNVERIFIED_DOMAINS === "true";
    const status = allowUnverified ? await provider.getDomainStatus(name) : "pending";
    const verificationToken = `dispatchr-verify=${crypto.randomBytes(16).toString("hex")}`;
    const dkimTokens = providerRecords
      .filter((r) => r.type === "CNAME" && r.name.includes("._domainkey."))
      .map((r) => r.name.split("._domainkey.")[0] ?? "")
      .filter(Boolean);

    const verifiedAt = status === "verified" ? new Date() : null;

    const [created] = await db
      .insert(domains)
      .values({
        teamId: team.id,
        name,
        region,
        status,
        dkimTokens,
        verificationToken,
        verifiedAt,
      })
      .returning();

    if (!created) {
      return jsonError(
        c,
        500,
        "application_error",
        "Failed to register domain.",
      );
    }

    return c.json(
      formatDomainResponse(created, providerRecords, provider.name),
      201,
    );
  });

  router.get("/", async (c) => {
    const team = c.get("team");

    const rows = await db
      .select()
      .from(domains)
      .where(eq(domains.teamId, team.id))
      .orderBy(desc(domains.createdAt));

    return c.json({
      object: "list",
      data: rows.map((row) => formatDomainResponse(row, [], provider.name)),
    });
  });

  router.get("/:id", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Domain not found.");
    }

    const team = c.get("team");

    const [row] = await db
      .select()
      .from(domains)
      .where(and(eq(domains.id, id), eq(domains.teamId, team.id)))
      .limit(1);

    if (!row) {
      return jsonError(c, 404, "not_found", "Domain not found.");
    }

    return c.json(formatDomainResponse(row, [], provider.name));
  });

  router.patch("/:id", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Domain not found.");
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return jsonError(c, 400, "validation_error", "Request body must be valid JSON.");
    }

    const parsed = patchDomainSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonError(
        c,
        422,
        "validation_error",
        parsed.error.issues[0]?.message ?? "Invalid request payload.",
      );
    }

    const team = c.get("team");
    const updates: Partial<typeof domains.$inferInsert> = {};
    if (parsed.data.track_opens !== undefined) updates.trackOpens = parsed.data.track_opens;
    if (parsed.data.track_clicks !== undefined) updates.trackClicks = parsed.data.track_clicks;

    const [updated] = await db
      .update(domains)
      .set(updates)
      .where(and(eq(domains.id, id), eq(domains.teamId, team.id)))
      .returning();

    if (!updated) {
      return jsonError(c, 404, "not_found", "Domain not found.");
    }

    return c.json(formatDomainResponse(updated, [], provider.name));
  });

  router.post("/:id/verify", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Domain not found.");
    }

    const team = c.get("team");
    const [row] = await db
      .select()
      .from(domains)
      .where(and(eq(domains.id, id), eq(domains.teamId, team.id)))
      .limit(1);

    if (!row) {
      return jsonError(c, 404, "not_found", "Domain not found.");
    }

    if (row.status === "verified") {
      return c.json(formatDomainResponse(row, [], provider.name));
    }

    const expectedToken = row.verificationToken;
    if (!expectedToken) {
      return jsonError(
        c,
        422,
        "validation_error",
        "Domain has no verification token. Delete and re-add the domain.",
      );
    }

    const txtHost = `_dispatchr.${row.name}`;
    let records: string[][] = [];
    try {
      records = await resolveTxt(txtHost);
    } catch {
      return jsonError(
        c,
        400,
        "validation_error",
        `TXT record not found at ${txtHost}. Publish "${expectedToken}" and try again.`,
      );
    }

    const matched = records.some((chunks) =>
      chunks.join("").trim() === expectedToken,
    );

    if (!matched) {
      return jsonError(
        c,
        400,
        "validation_error",
        `TXT record at ${txtHost} does not match expected token "${expectedToken}".`,
      );
    }

    const [updated] = await db
      .update(domains)
      .set({ status: "verified", verifiedAt: new Date() })
      .where(and(eq(domains.id, id), eq(domains.teamId, team.id)))
      .returning();

    if (!updated) {
      return jsonError(c, 500, "application_error", "Failed to update domain status.");
    }

    return c.json(formatDomainResponse(updated, [], provider.name));
  });

  router.delete("/:id", async (c) => {
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return jsonError(c, 404, "not_found", "Domain not found.");
    }

    const team = c.get("team");

    const deleted = await db
      .delete(domains)
      .where(and(eq(domains.id, id), eq(domains.teamId, team.id)))
      .returning({ id: domains.id });

    if (deleted.length === 0) {
      return jsonError(c, 404, "not_found", "Domain not found.");
    }

    return c.json({
      object: "domain",
      id,
      deleted: true,
    });
  });

  return router;
}

