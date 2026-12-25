import crypto from "node:crypto";
import {
  accounts,
  eq,
  sessions,
  teamMembers,
  teams,
  users,
  verifications,
} from "@dispatchr/db";
import { SmtpProvider } from "@dispatchr/providers";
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
const requireEmailVerification = process.env.REQUIRE_EMAIL_VERIFICATION === "true";
const disableSignUp = process.env.DISABLE_SIGNUP === "true";

async function sendSystemEmail(to: string, subject: string, html: string, text: string) {
  const from =
    process.env.SYSTEM_FROM_EMAIL ||
    process.env.SMTP_USER ||
    "Dispatchr <no-reply@localhost>";
  const smtp = new SmtpProvider();
  try {
    await smtp.send({
      from,
      to: [to],
      subject,
      html,
      text,
    });
  } finally {
    smtp.close();
  }
}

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
    disableSignUp,
    requireEmailVerification,
    minPasswordLength: 8,
  },
  emailVerification: requireEmailVerification
    ? {
        sendOnSignUp: true,
        autoSignInAfterVerification: true,
        sendVerificationEmail: async ({ user, url }) => {
          await sendSystemEmail(
            user.email,
            "Verify your Dispatchr email",
            `<p>Hi ${user.name || "there"},</p><p>Click the link below to verify your email and activate your Dispatchr workspace:</p><p><a href="${url}">Verify email address</a></p>`,
            `Verify your Dispatchr email address: ${url}`,
          );
        },
      }
    : undefined,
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
            await db
              .insert(teamMembers)
              .values({
                teamId: existing[0]!.id,
                userId: user.id,
                role: "owner",
              })
              .onConflictDoNothing();
            return;
          }

          const displayName = user.name?.trim() || user.email.split("@")[0] || "Dispatchr";
          const [createdTeam] = await db
            .insert(teams)
            .values({
              name: `${displayName}'s Workspace`,
              slug: buildTeamSlug(user.name || user.email),
              ownerId: user.id,
            })
            .returning({ id: teams.id });

          if (createdTeam) {
            await db
              .insert(teamMembers)
              .values({
                teamId: createdTeam.id,
                userId: user.id,
                role: "owner",
              })
              .onConflictDoNothing();
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});
