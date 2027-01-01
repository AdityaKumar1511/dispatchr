import { and, apiKeys, domains, eq, lt } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { generateApiKey } from "@/lib/keys";
import { getDashboardContext } from "@/lib/session";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function POST(request: NextRequest) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { to?: string; from?: string; subject?: string } = {};
  try {
    body = (await request.json()) as {
      to?: string;
      from?: string;
      subject?: string;
    };
  } catch {
    body = {};
  }

  const db = getDb();
  const [verifiedDomain] = await db
    .select()
    .from(domains)
    .where(and(eq(domains.teamId, ctx.team.id), eq(domains.status, "verified")))
    .limit(1);

  const fromAddress =
    body.from?.trim() ||
    (verifiedDomain
      ? `Dispatchr <hello@${verifiedDomain.name}>`
      : "Dispatchr <hello@example.com>");
  const toAddress = body.to?.trim() || ctx.user.email;
  const timestamp = new Date().toISOString();
  const subject =
    body.subject?.trim() ||
    `Dispatchr test email · ${timestamp.slice(11, 19)} UTC`;

  const safeTeamName = escapeHtml(ctx.team.name);
  const safeToAddress = escapeHtml(toAddress);
  const safeTimestamp = escapeHtml(timestamp);

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f7f9;color:#0f141c;font-family:ui-sans-serif,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <div style="max-width:520px;margin:0 auto;border:1px solid #eaedf1;border-radius:16px;background:#ffffff;padding:28px;box-shadow:0 6px 20px rgba(15,20,28,0.05);">
      <div style="font-size:16px;font-weight:700;letter-spacing:-0.02em;color:#0f141c;margin-bottom:16px;">
        <span style="display:inline-block;width:10px;height:10px;border-radius:999px;background:#3b82f6;margin-right:6px;"></span>dispatchr
      </div>
      <h1 style="margin:0 0 10px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#0f141c;">
        Pipeline verification passed
      </h1>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#667080;">
        This test email was submitted through <strong style="color:#0f141c;">POST /emails</strong>,
        persisted in Postgres, and queued on <code style="background:#f2f4f7;padding:2px 6px;border-radius:6px;font-size:12px;color:#0f141c;">send-email</code>.
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;border-top:1px solid #eaedf1;">
        <tr><td style="padding:10px 0 6px;color:#667080;">Workspace</td><td style="padding:10px 0 6px;text-align:right;font-weight:500;color:#0f141c;">${safeTeamName}</td></tr>
        <tr><td style="padding:6px 0;color:#667080;">Recipient</td><td style="padding:6px 0;text-align:right;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#0f141c;">${safeToAddress}</td></tr>
        <tr><td style="padding:6px 0 0;color:#667080;">Timestamp</td><td style="padding:6px 0 0;text-align:right;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#2752e7;">${safeTimestamp}</td></tr>
      </table>
    </div>
  </body>
</html>`;

  // Reap any orphaned ephemeral probe keys from interrupted requests.
  const staleProbeCutoff = new Date(Date.now() - 5 * 60 * 1000);
  await db
    .delete(apiKeys)
    .where(
      and(
        eq(apiKeys.teamId, ctx.team.id),
        eq(apiKeys.name, "__dashboard_probe__"),
        lt(apiKeys.createdAt, staleProbeCutoff),
      ),
    );

  const { plaintext, keyHash, prefix } = generateApiKey();
  const [ephemeralKey] = await db
    .insert(apiKeys)
    .values({
      teamId: ctx.team.id,
      name: "__dashboard_probe__",
      keyHash,
      prefix,
      permission: "sending",
    })
    .returning({ id: apiKeys.id });

  if (!ephemeralKey) {
    return NextResponse.json(
      { error: "Failed to provision temporary sending key." },
      { status: 500 },
    );
  }

  const apiBaseUrl = (
    process.env.API_BASE_URL ?? "http://localhost:3001"
  ).replace(/\/+$/, "");

  try {
    const response = await fetch(`${apiBaseUrl}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${plaintext}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [toAddress],
        subject,
        html,
        text: `Dispatchr live probe sent to ${toAddress} at ${timestamp}`,
        headers: {
          "X-Dispatchr-Probe": "dashboard",
        },
        tags: [{ name: "source", value: "dashboard_probe" }],
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    if (!response.ok) {
      return NextResponse.json(
        {
          error:
            payload.message ||
            `POST /emails returned HTTP ${response.status}`,
        },
        { status: response.status },
      );
    }

    return NextResponse.json({ id: payload.id });
  } catch (err) {
    return NextResponse.json(
      {
        error: `Could not reach Dispatchr API at ${apiBaseUrl}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      },
      { status: 502 },
    );
  } finally {
    await db.delete(apiKeys).where(eq(apiKeys.id, ephemeralKey.id));
  }
}
