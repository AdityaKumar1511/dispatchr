import { desc, eq, suppressions } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { canManageWorkspace } from "@/lib/guards";
import { getDashboardContext } from "@/lib/session";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(suppressions)
    .where(eq(suppressions.teamId, ctx.team.id))
    .orderBy(desc(suppressions.createdAt));

  return NextResponse.json({
    data: rows.map((row) => ({
      id: row.id,
      address: row.address,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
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
      { error: "Only owners and admins can add suppressions." },
      { status: 403 },
    );
  }

  let body: { address?: string; reason?: string };
  try {
    body = (await request.json()) as { address?: string; reason?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const address = body.address?.trim().toLowerCase() ?? "";
  const reason = body.reason?.trim() ?? "";

  if (!EMAIL_REGEX.test(address)) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 422 },
    );
  }
  if (!reason || reason.length > 255) {
    return NextResponse.json(
      { error: "Reason must be between 1 and 255 characters." },
      { status: 422 },
    );
  }

  const db = getDb();
  const [record] = await db
    .insert(suppressions)
    .values({
      teamId: ctx.team.id,
      address,
      reason,
    })
    .onConflictDoUpdate({
      target: [suppressions.teamId, suppressions.address],
      set: { reason },
    })
    .returning();

  if (!record) {
    return NextResponse.json(
      { error: "Failed to add suppression." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      id: record.id,
      address: record.address,
      reason: record.reason,
      createdAt: record.createdAt.toISOString(),
    },
    { status: 201 },
  );
}
