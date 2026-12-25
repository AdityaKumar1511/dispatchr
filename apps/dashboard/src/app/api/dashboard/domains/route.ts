import crypto from "node:crypto";
import { and, desc, domains, eq } from "@dispatchr/db";
import { createEmailProvider } from "@dispatchr/providers";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { canManageWorkspace } from "@/lib/guards";
import { buildDomainDnsRecords } from "@/lib/dns-records";
import { getDashboardContext } from "@/lib/session";

const DOMAIN_REGEX =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export async function GET() {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const providerName = process.env.PROVIDER ?? "smtp";

  const rows = await db
    .select()
    .from(domains)
    .where(eq(domains.teamId, ctx.team.id))
    .orderBy(desc(domains.createdAt));

  return NextResponse.json({
    provider: providerName,
    data: rows.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status,
      region: row.region,
      dkimTokens: row.dkimTokens,
      verificationToken: row.verificationToken,
      verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      records: buildDomainDnsRecords(
        row.name,
        row.status,
        row.dkimTokens,
        providerName,
      ),
    })),
  });
}

export async function POST(request: NextRequest) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can add domains." },
      { status: 403 },
    );
  }

  let body: { name?: string; region?: string };
  try {
    body = (await request.json()) as { name?: string; region?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = body.name?.trim().toLowerCase() ?? "";
  if (!DOMAIN_REGEX.test(name)) {
    return NextResponse.json(
      { error: "Enter a valid domain name (e.g. mail.example.com)." },
      { status: 422 },
    );
  }

  const region = body.region?.trim() || "smtp";
  const db = getDb();

  const [existing] = await db
    .select({ id: domains.id })
    .from(domains)
    .where(and(eq(domains.teamId, ctx.team.id), eq(domains.name, name)))
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { error: `Domain "${name}" is already registered.` },
      { status: 409 },
    );
  }

  const provider = createEmailProvider();
  const providerRecords = await provider.createDomain(name);
  const allowUnverified = process.env.ALLOW_UNVERIFIED_DOMAINS === "true";
  const status = allowUnverified ? await provider.getDomainStatus(name) : "pending";
  const verificationToken = `dispatchr-verify=${crypto.randomBytes(16).toString("hex")}`;
  const dkimTokens = providerRecords
    .filter((r) => r.type === "CNAME" && r.name.includes("._domainkey."))
    .map((r) => r.name.split("._domainkey.")[0] ?? "")
    .filter(Boolean);

  const [created] = await db
    .insert(domains)
    .values({
      teamId: ctx.team.id,
      name,
      region,
      status,
      dkimTokens,
      verificationToken,
      verifiedAt: status === "verified" ? new Date() : null,
    })
    .returning();

  if (!created) {
    return NextResponse.json(
      { error: "Failed to register domain." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      id: created.id,
      name: created.name,
      status: created.status,
      region: created.region,
      dkimTokens: created.dkimTokens,
      verificationToken: created.verificationToken,
      verifiedAt: created.verifiedAt ? created.verifiedAt.toISOString() : null,
      createdAt: created.createdAt.toISOString(),
      records: buildDomainDnsRecords(
        created.name,
        created.status,
        created.dkimTokens,
        provider.name,
      ),
    },
    { status: 201 },
  );
}
