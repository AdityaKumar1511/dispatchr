import { and, eq, suppressions } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { canManageWorkspace } from "@/lib/guards";
import { getDashboardContext } from "@/lib/session";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ address: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can remove suppressions." },
      { status: 403 },
    );
  }

  const { address: rawAddress } = await context.params;
  let address: string;
  try {
    address = decodeURIComponent(rawAddress).trim().toLowerCase();
  } catch {
    return NextResponse.json({ error: "Invalid email address encoding." }, { status: 400 });
  }

  const db = getDb();
  const deleted = await db
    .delete(suppressions)
    .where(
      and(
        eq(suppressions.teamId, ctx.team.id),
        eq(suppressions.address, address),
      ),
    )
    .returning({ id: suppressions.id });

  if (deleted.length === 0) {
    return NextResponse.json(
      { error: "Suppression entry not found." },
      { status: 404 },
    );
  }

  return NextResponse.json({ deleted: true, address });
}
