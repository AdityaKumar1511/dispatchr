import crypto from "node:crypto";
import { eq, teamMembers, teams, type Team } from "@dispatchr/db";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { getDb } from "./db";

export interface DashboardContext {
  user: {
    id: string;
    email: string;
    name: string;
  };
  team: Team;
  role: "owner" | "admin" | "member";
}

export async function getDashboardContext(): Promise<DashboardContext | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    return null;
  }

  const db = getDb();

  // Check team_members first so invited members resolve to their workspace
  const [membership] = await db
    .select({ team: teams, role: teamMembers.role })
    .from(teamMembers)
    .innerJoin(teams, eq(teamMembers.teamId, teams.id))
    .where(eq(teamMembers.userId, session.user.id))
    .limit(1);

  if (membership) {
    return {
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
      },
      team: membership.team,
      role: membership.role,
    };
  }

  const [ownedTeam] = await db
    .select()
    .from(teams)
    .where(eq(teams.ownerId, session.user.id))
    .limit(1);

  if (ownedTeam) {
    await db
      .insert(teamMembers)
      .values({ teamId: ownedTeam.id, userId: session.user.id, role: "owner" })
      .onConflictDoNothing();

    return {
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
      },
      team: ownedTeam,
      role: "owner",
    };
  }

  const base =
    session.user.name
      ?.toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "team";
  const slug = `${base}-${crypto.randomBytes(3).toString("hex")}`;

  const [created] = await db
    .insert(teams)
    .values({
      name: `${session.user.name || "My"}'s Workspace`,
      slug,
      ownerId: session.user.id,
    })
    .returning();

  if (!created) {
    throw new Error("Unable to provision workspace team for user.");
  }

  await db
    .insert(teamMembers)
    .values({ teamId: created.id, userId: session.user.id, role: "owner" })
    .onConflictDoNothing();

  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    },
    team: created,
    role: "owner",
  };
}

export async function requireDashboardContext(): Promise<DashboardContext> {
  const ctx = await getDashboardContext();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}
