import { resolveTxt } from "node:dns/promises";
import { and, domains, eq } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { canManageWorkspace, isValidUuid } from "@/lib/guards";
import { getDashboardContext } from "@/lib/session";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can verify domains." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Domain not found." }, { status: 404 });
  }
  const db = getDb();

  const [row] = await db
    .select()
    .from(domains)
    .where(and(eq(domains.id, id), eq(domains.teamId, ctx.team.id)))
    .limit(1);

  if (!row) {
    return NextResponse.json({ error: "Domain not found." }, { status: 404 });
  }

  if (row.status === "verified") {
    return NextResponse.json({ verified: true, status: "verified" });
  }

  const expectedToken = row.verificationToken;
  if (!expectedToken) {
    return NextResponse.json(
      { error: "Domain has no verification token. Delete and re-add it." },
      { status: 422 },
    );
  }

  const txtHost = `_dispatchr.${row.name}`;
  let records: string[][] = [];
  try {
    records = await resolveTxt(txtHost);
  } catch {
    return NextResponse.json(
      {
        error: `TXT record not found at ${txtHost}. Add "${expectedToken}" and try again.`,
      },
      { status: 400 },
    );
  }

  const matched = records.some(
    (chunks) => chunks.join("").trim() === expectedToken,
  );
  if (!matched) {
    return NextResponse.json(
      {
        error: `TXT record at ${txtHost} does not match "${expectedToken}".`,
      },
      { status: 400 },
    );
  }

  const verifiedAt = new Date();
  await db
    .update(domains)
    .set({ status: "verified", verifiedAt })
    .where(and(eq(domains.id, id), eq(domains.teamId, ctx.team.id)));

  return NextResponse.json({
    verified: true,
    status: "verified",
    verifiedAt: verifiedAt.toISOString(),
  });
}
