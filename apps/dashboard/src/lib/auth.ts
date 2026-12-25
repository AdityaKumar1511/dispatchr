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

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderAuthEmailHtml(opts: {
  title: string;
  greeting: string;
  body: string;
  ctaLabel: string;
  url: string;
  footnote: string;
}): string {
  const safeUrl = escapeHtml(opts.url);
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f7f9;color:#0f141c;font-family:ui-sans-serif,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <div style="max-width:480px;margin:0 auto;border:1px solid #eaedf1;border-radius:16px;background:#ffffff;padding:28px;box-shadow:0 6px 20px rgba(15,20,28,0.05);">
      <div style="font-size:16px;font-weight:700;letter-spacing:-0.02em;color:#0f141c;margin-bottom:18px;">
        <span style="display:inline-block;width:10px;height:10px;border-radius:999px;background:#3b82f6;margin-right:6px;"></span>dispatchr
      </div>
      <h1 style="margin:0 0 10px;font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#0f141c;">
        ${escapeHtml(opts.title)}
      </h1>
      <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#363d49;">
        ${escapeHtml(opts.greeting)}
      </p>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#667080;">
        ${escapeHtml(opts.body)}
      </p>
      <a href="${safeUrl}" style="display:inline-block;background:#0f141c;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:10px 20px;border-radius:999px;">
        ${escapeHtml(opts.ctaLabel)}
      </a>
      <p style="margin:20px 0 0;font-size:11.5px;line-height:1.5;color:#8c95a4;word-break:break-all;">
        ${escapeHtml(opts.footnote)}<br/>
        <a href="${safeUrl}" style="color:#2752e7;">${safeUrl}</a>
      </p>
    </div>
  </body>
</html>`;
}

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

export function getAuthProvidersConfig() {
  const githubEnabled = Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() &&
      process.env.GITHUB_CLIENT_SECRET?.trim(),
  );
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
  const emailPasswordEnabled =
    process.env.ENABLE_EMAIL_PASSWORD_AUTH !== "false";

  return {
    githubEnabled,
    googleEnabled,
    emailPasswordEnabled,
    requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === "true",
    disableSignUp: process.env.DISABLE_SIGNUP === "true",
  };
}

const db = getDb();
const authConfig = getAuthProvidersConfig();

const socialProviders: {
  github?: { clientId: string; clientSecret: string };
  google?: { clientId: string; clientSecret: string };
} = {};

if (authConfig.githubEnabled) {
  socialProviders.github = {
    clientId: process.env.GITHUB_CLIENT_ID!.trim(),
    clientSecret: process.env.GITHUB_CLIENT_SECRET!.trim(),
  };
}

if (authConfig.googleEnabled) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
  };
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
  socialProviders,
  emailAndPassword: {
    enabled: authConfig.emailPasswordEnabled,
    disableSignUp: authConfig.disableSignUp,
    requireEmailVerification: authConfig.requireEmailVerification,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      const name = user.name?.trim() || "there";
      await sendSystemEmail(
        user.email,
        "Reset your Dispatchr password",
        renderAuthEmailHtml({
          title: "Reset your password",
          greeting: `Hi ${name},`,
          body: "We received a request to reset your Dispatchr password. Click the button below to choose a new one.",
          ctaLabel: "Reset password",
          url,
          footnote: "If you didn't request this, you can safely ignore this email. Or copy this link:",
        }),
        `Hi ${name},\n\nReset your Dispatchr password using this link:\n${url}\n\nIf you didn't request this, you can safely ignore this email.`,
      );
    },
  },
  emailVerification: {
    sendOnSignUp: authConfig.requireEmailVerification,
    sendOnSignIn: authConfig.requireEmailVerification,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      const name = user.name?.trim() || "there";
      await sendSystemEmail(
        user.email,
        "Verify your Dispatchr email",
        renderAuthEmailHtml({
          title: "Verify your email",
          greeting: `Hi ${name},`,
          body: "Confirm your email address to activate your Dispatchr workspace and start sending.",
          ctaLabel: "Verify email address",
          url,
          footnote: "Or copy and paste this link into your browser:",
        }),
        `Hi ${name},\n\nVerify your Dispatchr email address by opening this link:\n${url}\n`,
      );
    },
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
