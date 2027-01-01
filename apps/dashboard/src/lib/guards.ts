import dns from "node:dns/promises";
import net from "node:net";
import { isBlockedIpAddress } from "@dispatchr/webhooks";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function canManageWorkspace(role: string): boolean {
  return role === "owner" || role === "admin";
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

  let addresses: Array<{ address: string }>;
  try {
    addresses = await dns.lookup(normalized, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve SMTP host "${host}".`);
  }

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
