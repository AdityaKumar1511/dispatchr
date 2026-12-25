import { and, eq, teamMembers, users } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { isValidUuid } from "@/lib/guards";
import { getDashboardContext } from "@/lib/session";

export async function GET() {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const rows = await db
    .select({
      id: teamMembers.id,
      userId: teamMembers.userId,
      role: teamMembers.role,
      createdAt: teamMembers.createdAt,
      email: users.email,
      name: users.name,
    })
    .from(teamMembers)
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(eq(teamMembers.teamId, ctx.team.id));

  return NextResponse.json({
    currentRole: ctx.role,
    data: rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      role: r.role,
      email: r.email,
      name: r.name || r.email.split("@")[0] || "Member",
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: NextRequest) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.role !== "owner" && ctx.role !== "admin") {
    return NextResponse.json(
      { error: "Only owners and admins can add workspace members." },
      { status: 403 },
    );
  }

  let body: { email?: unknown; role?: unknown };
  try {
    body = (await request.json()) as { email?: unknown; role?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = body.role === "admin" ? "admin" : "member";

  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Enter a valid user email address." },
      { status: 422 },
    );
  }

  const db = getDb();
  const [targetUser] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!targetUser) {
    return NextResponse.json(
      { error: "No Dispatchr account found for that email. Ask them to sign up first." },
      { status: 404 },
    );
  }

  const [existing] = await db
    .select({ id: teamMembers.id })
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.teamId, ctx.team.id),
        eq(teamMembers.userId, targetUser.id),
      ),
    )
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { error: "That user is already a member of this workspace." },
      { status: 409 },
    );
  }

  const [created] = await db
    .insert(teamMembers)
    .values({
      teamId: ctx.team.id,
      userId: targetUser.id,
      role,
    })
    .returning();

  if (!created) {
    return NextResponse.json(
      { error: "Failed to add member." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      data: {
        id: created.id,
        userId: created.userId,
        role: created.role,
        email: targetUser.email,
        name: targetUser.name || targetUser.email.split("@")[0] || "Member",
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 },
  );
}

export async function DELETE(request: NextRequest) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.role !== "owner" && ctx.role !== "admin") {
    return NextResponse.json(
      { error: "Only owners and admins can remove workspace members." },
      { status: 403 },
    );
  }

  const memberId = request.nextUrl.searchParams.get("id") ?? "";
  if (!memberId || !isValidUuid(memberId)) {
    return NextResponse.json({ error: "Invalid member id." }, { status: 400 });
  }

  const db = getDb();
  const [target] = await db
    .select()
    .from(teamMembers)
    .where(
      and(
        eq(teamMembers.id, memberId),
        eq(teamMembers.teamId, ctx.team.id),
      ),
    )
    .limit(1);

  if (!target) {
    return NextResponse.json({ error: "Member not found." }, { status: 404 });
  }

  if (target.role === "owner") {
    return NextResponse.json(
      { error: "The workspace owner cannot be removed." },
      { status: 400 },
    );
  }

  await db.delete(teamMembers).where(eq(teamMembers.id, target.id));
  return NextResponse.json({ deleted: true });
}
