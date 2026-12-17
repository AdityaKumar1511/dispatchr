import crypto from "node:crypto";
import {
  accounts,
  eq,
  sessions,
  teams,
  users,
  verifications,
} from "@dispatchr/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "./db";

function buildTeamSlug(nameOrEmail: string): string {
  const base = nameOrEmail
    .split("@")[0]
    ?.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base || "team"}-${suffix}`;
}

const db = getDb();

export const auth = betterAuth({
  secret:
    process.env.BETTER_AUTH_SECRET ||
    "dispatchr-dev-only-secret-change-in-production-32b",
  baseURL:
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: users,
      session: sessions,
      account: accounts,
      verification: verifications,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  advanced: {
    database: {
      generateId: "uuid",
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          const existing = await db
            .select({ id: teams.id })
            .from(teams)
            .where(eq(teams.ownerId, user.id))
            .limit(1);

          if (existing.length > 0) {
            return;
          }

          const displayName = user.name?.trim() || user.email.split("@")[0] || "Dispatchr";
          await db.insert(teams).values({
            name: `${displayName}'s Workspace`,
            slug: buildTeamSlug(user.name || user.email),
            ownerId: user.id,
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});
