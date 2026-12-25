import { encryptSecret, eq, teamSmtpConfigs } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { assertSafeSmtpHost, canManageWorkspace } from "@/lib/guards";
import { getDashboardContext } from "@/lib/session";

const HOST_REGEX = /^[a-zA-Z0-9.-]{1,253}$/;

export async function GET() {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const [cfg] = await db
    .select({
      host: teamSmtpConfigs.host,
      port: teamSmtpConfigs.port,
      secure: teamSmtpConfigs.secure,
      username: teamSmtpConfigs.username,
      encryptedPass: teamSmtpConfigs.encryptedPass,
      fromEmail: teamSmtpConfigs.fromEmail,
      verifiedAt: teamSmtpConfigs.verifiedAt,
      lastError: teamSmtpConfigs.lastError,
      updatedAt: teamSmtpConfigs.updatedAt,
    })
    .from(teamSmtpConfigs)
    .where(eq(teamSmtpConfigs.teamId, ctx.team.id))
    .limit(1);

  return NextResponse.json({
    allowGlobalFallback: process.env.ALLOW_GLOBAL_SMTP_FALLBACK === "true",
    data: cfg
      ? {
          host: cfg.host,
          port: cfg.port,
          secure: cfg.secure,
          username: cfg.username,
          hasPassword: Boolean(cfg.encryptedPass),
          fromEmail: cfg.fromEmail,
          verifiedAt: cfg.verifiedAt ? cfg.verifiedAt.toISOString() : null,
          lastError: cfg.lastError,
          updatedAt: cfg.updatedAt.toISOString(),
        }
      : null,
  });
}

export async function PUT(request: NextRequest) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can configure SMTP." },
      { status: 403 },
    );
  }

  let body: {
    host?: unknown;
    port?: unknown;
    secure?: unknown;
    username?: unknown;
    password?: unknown;
    fromEmail?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const host = typeof body.host === "string" ? body.host.trim() : "";
  if (!HOST_REGEX.test(host)) {
    return NextResponse.json(
      { error: "Enter a valid SMTP host (e.g. smtp-relay.brevo.com)." },
      { status: 422 },
    );
  }

  try {
    await assertSafeSmtpHost(host);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid SMTP host." },
      { status: 400 },
    );
  }

  const port = Number(body.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return NextResponse.json(
      { error: "Port must be a number between 1 and 65535." },
      { status: 422 },
    );
  }

  const secure = body.secure === true;
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const rawPassword = typeof body.password === "string" ? body.password : "";
  const fromEmail =
    typeof body.fromEmail === "string" && body.fromEmail.trim()
      ? body.fromEmail.trim()
      : null;

  const db = getDb();
  const [existing] = await db
    .select({ encryptedPass: teamSmtpConfigs.encryptedPass })
    .from(teamSmtpConfigs)
    .where(eq(teamSmtpConfigs.teamId, ctx.team.id))
    .limit(1);

  const encryptedPass =
    rawPassword.length > 0
      ? encryptSecret(rawPassword)
      : (existing?.encryptedPass ?? "");

  const now = new Date();
  const [saved] = await db
    .insert(teamSmtpConfigs)
    .values({
      teamId: ctx.team.id,
      host,
      port,
      secure,
      username,
      encryptedPass,
      fromEmail,
      verifiedAt: null,
      lastError: null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: teamSmtpConfigs.teamId,
      set: {
        host,
        port,
        secure,
        username,
        encryptedPass,
        fromEmail,
        verifiedAt: null,
        lastError: null,
        updatedAt: now,
      },
    })
    .returning();

  if (!saved) {
    return NextResponse.json(
      { error: "Failed to save SMTP configuration." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    data: {
      host: saved.host,
      port: saved.port,
      secure: saved.secure,
      username: saved.username,
      hasPassword: Boolean(saved.encryptedPass),
      fromEmail: saved.fromEmail,
      verifiedAt: saved.verifiedAt ? saved.verifiedAt.toISOString() : null,
      lastError: saved.lastError,
      updatedAt: saved.updatedAt.toISOString(),
    },
  });
}

export async function DELETE() {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can remove SMTP." },
      { status: 403 },
    );
  }

  const db = getDb();
  await db
    .delete(teamSmtpConfigs)
    .where(eq(teamSmtpConfigs.teamId, ctx.team.id));

  return NextResponse.json({ deleted: true });
}
