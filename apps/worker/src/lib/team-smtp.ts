import dns from "node:dns/promises";
import net from "node:net";
import { decryptSecret, eq, teamSmtpConfigs, type Database } from "@dispatchr/db";
import { SmtpProvider, type EmailProvider } from "@dispatchr/providers";
import { isBlockedIpAddress } from "@dispatchr/webhooks";

export interface ResolvedProvider {
  provider: EmailProvider;
  providerLabel: string;
  close?: () => void;
}

export async function assertSafeSmtpHost(host: string): Promise<string | undefined> {
  if (process.env.ALLOW_PRIVATE_SMTP === "true") {
    return undefined;
  }

  const normalized = host.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!normalized || normalized === "localhost") {
    throw new Error("SMTP host cannot point to localhost or an internal address.");
  }

  if (net.isIP(normalized)) {
    if (isBlockedIpAddress(normalized)) {
      throw new Error(
        `SMTP host resolves to a blocked private/internal IP (${normalized}).`,
      );
    }
    return normalized;
  }

  const addresses = await dns.lookup(normalized, { all: true, verbatim: true });
  if (addresses.length === 0) {
    throw new Error(`SMTP host "${host}" has no DNS records.`);
  }

  const blocked = addresses.find((a) => isBlockedIpAddress(a.address));
  if (blocked) {
    throw new Error(
      `SMTP host resolves to a blocked private/internal IP (${blocked.address}).`,
    );
  }

  return addresses[0]!.address;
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
    const pinnedIp = await assertSafeSmtpHost(cfg.host);
    const pass = cfg.encryptedPass ? decryptSecret(cfg.encryptedPass) : undefined;
    const isHostname = Boolean(pinnedIp && !net.isIP(cfg.host.trim().replace(/^\[|\]$/g, "")));
    const smtp = new SmtpProvider({
      host: pinnedIp ?? cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      user: cfg.username || undefined,
      pass: pass || undefined,
      ...(isHostname ? { servername: cfg.host.trim() } : {}),
    });

    return {
      provider: smtp,
      providerLabel: `smtp:${cfg.host}`,
      close: () => smtp.close(),
    };
  }

  if (process.env.ALLOW_GLOBAL_SMTP_FALLBACK !== "true") {
    throw new Error(
      "No SMTP relay configured for this workspace. Configure one in Settings → SMTP relay.",
    );
  }

  return {
    provider: fallbackProvider,
    providerLabel: fallbackProvider.name,
  };
}
