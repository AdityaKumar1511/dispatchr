import { and, domains, eq } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getDashboardContext } from "@/lib/session";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  const deleted = await db
    .delete(domains)
    .where(and(eq(domains.id, id), eq(domains.teamId, ctx.team.id)))
    .returning({ id: domains.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Domain not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id });
}
