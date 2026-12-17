import crypto from "node:crypto";
import { eq, teams, type Team } from "@dispatchr/db";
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
}

export async function getDashboardContext(): Promise<DashboardContext | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    return null;
  }

  const db = getDb();
  const [existingTeam] = await db
    .select()
    .from(teams)
    .where(eq(teams.ownerId, session.user.id))
    .limit(1);

  if (existingTeam) {
    return {
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
      },
      team: existingTeam,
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

  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    },
    team: created,
  };
}

export async function requireDashboardContext(): Promise<DashboardContext> {
  const ctx = await getDashboardContext();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}
