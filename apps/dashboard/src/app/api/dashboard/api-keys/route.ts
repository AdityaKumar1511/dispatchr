import { and, apiKeys, desc, domains, eq, ne } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { canManageWorkspace, isValidUuid } from "@/lib/guards";
import { generateApiKey } from "@/lib/keys";
import { getDashboardContext } from "@/lib/session";

export async function GET() {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const [rows, teamDomains] = await Promise.all([
    db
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
      .where(and(eq(apiKeys.teamId, ctx.team.id), ne(apiKeys.name, "__dashboard_probe__")))
      .orderBy(desc(apiKeys.createdAt)),
    db
      .select({ id: domains.id, name: domains.name })
      .from(domains)
      .where(eq(domains.teamId, ctx.team.id)),
  ]);

  const domainMap = new Map(teamDomains.map((d) => [d.id, d.name]));

  return NextResponse.json({
    data: rows.map((r) => ({
      id: r.id,
      name: r.name,
      prefix: r.prefix,
      permission: r.permission,
      domainId: r.domainId,
      domainName: r.domainId ? domainMap.get(r.domainId) ?? null : null,
      lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    })),
    domains: teamDomains,
  });
}

export async function POST(request: NextRequest) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can create API keys." },
      { status: 403 },
    );
  }

  let body: {
    name?: string;
    permission?: string;
    domainId?: string | null;
  };
  try {
    body = (await request.json()) as {
      name?: string;
      permission?: string;
      domainId?: string | null;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = body.name?.trim() ?? "";
  if (!name || name.length > 128) {
    return NextResponse.json(
      { error: "Key name must be between 1 and 128 characters." },
      { status: 422 },
    );
  }

  const permission = body.permission === "sending" ? "sending" : "full";
  const domainId = body.domainId ? body.domainId.trim() : null;
  const db = getDb();

  if (domainId) {
    if (!isValidUuid(domainId)) {
      return NextResponse.json({ error: "Invalid domainId." }, { status: 422 });
    }
    const [domain] = await db
      .select({ id: domains.id })
      .from(domains)
      .where(and(eq(domains.id, domainId), eq(domains.teamId, ctx.team.id)))
      .limit(1);

    if (!domain) {
      return NextResponse.json(
        { error: "Selected domain does not belong to your workspace." },
        { status: 404 },
      );
    }
  }

  const { plaintext, keyHash, prefix } = generateApiKey();
  const [created] = await db
    .insert(apiKeys)
    .values({
      teamId: ctx.team.id,
      name,
      keyHash,
      prefix,
      permission,
      domainId,
    })
    .returning();

  if (!created) {
    return NextResponse.json(
      { error: "Failed to create API key." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      id: created.id,
      name: created.name,
      prefix: created.prefix,
      permission: created.permission,
      domainId: created.domainId,
      token: plaintext,
      createdAt: created.createdAt.toISOString(),
    },
    { status: 201 },
  );
}
