import { decryptSecret, eq, teamSmtpConfigs, type Database } from "@dispatchr/db";
import { SmtpProvider, type EmailProvider } from "@dispatchr/providers";

export interface ResolvedProvider {
  provider: EmailProvider;
  providerLabel: string;
  close?: () => void;
}

export async function resolveTeamEmailProvider(
  db: Database,
  fallbackProvider: EmailProvider,
  teamId: string,
): Promise<ResolvedProvider> {
  const rows = await db
    .select()
    .from(teamSmtpConfigs)
    .where(eq(teamSmtpConfigs.teamId, teamId))
    .limit(1);

  const cfg = rows[0];
  if (cfg) {
    const pass = cfg.encryptedPass ? decryptSecret(cfg.encryptedPass) : undefined;
    const smtp = new SmtpProvider({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      user: cfg.username || undefined,
      pass: pass || undefined,
    });

    return {
      provider: smtp,
      providerLabel: `smtp:${cfg.host}`,
      close: () => smtp.close(),
    };
  }

  if (process.env.ALLOW_GLOBAL_SMTP_FALLBACK === "false") {
    throw new Error(
      "No SMTP relay configured for this workspace. Configure one in Settings → SMTP relay.",
    );
  }

  return {
    provider: fallbackProvider,
    providerLabel: fallbackProvider.name,
  };
}
