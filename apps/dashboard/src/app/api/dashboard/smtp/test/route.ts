import net from "node:net";
import { decryptSecret, eq, teamSmtpConfigs } from "@dispatchr/db";
import { SmtpProvider } from "@dispatchr/providers";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { assertSafeSmtpHost, canManageWorkspace } from "@/lib/guards";
import { getDashboardContext } from "@/lib/session";

export async function POST() {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can test SMTP." },
      { status: 403 },
    );
  }

  const db = getDb();
  const [cfg] = await db
    .select()
    .from(teamSmtpConfigs)
    .where(eq(teamSmtpConfigs.teamId, ctx.team.id))
    .limit(1);

  if (!cfg) {
    return NextResponse.json(
      { error: "Save an SMTP relay configuration before testing." },
      { status: 404 },
    );
  }

  let pinnedIp: string | undefined;
  try {
    pinnedIp = await assertSafeSmtpHost(cfg.host);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Blocked SMTP host." },
      { status: 400 },
    );
  }

  let pass: string | undefined;
  try {
    pass = cfg.encryptedPass ? decryptSecret(cfg.encryptedPass) : undefined;
  } catch (err) {
    return NextResponse.json(
      {
        error: `Could not decrypt saved SMTP password: ${
          err instanceof Error ? err.message : String(err)
        }`,
      },
      { status: 500 },
    );
  }

  const isHostname = Boolean(pinnedIp && !net.isIP(cfg.host.trim().replace(/^\[|\]$/g, "")));
  const provider = new SmtpProvider({
    host: pinnedIp ?? cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    user: cfg.username || undefined,
    pass: pass || undefined,
    ...(isHostname ? { servername: cfg.host.trim() } : {}),
  });

  try {
    await provider.verify();
    const verifiedAt = new Date();
    await db
      .update(teamSmtpConfigs)
      .set({ verifiedAt, lastError: null, updatedAt: verifiedAt })
      .where(eq(teamSmtpConfigs.teamId, ctx.team.id));

    return NextResponse.json({
      ok: true,
      verifiedAt: verifiedAt.toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db
      .update(teamSmtpConfigs)
      .set({ lastError: message, updatedAt: new Date() })
      .where(eq(teamSmtpConfigs.teamId, ctx.team.id));

    return NextResponse.json(
      { ok: false, error: message },
      { status: 400 },
    );
  } finally {
    provider.close();
  }
}
