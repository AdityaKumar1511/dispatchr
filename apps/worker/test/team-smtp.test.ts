import crypto from "node:crypto";
import { decryptSecret, encryptSecret, getTableName, type Database } from "@dispatchr/db";
import type { EmailProvider } from "@dispatchr/providers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveTeamEmailProvider } from "../src/lib/team-smtp.js";

function createSmtpMockDb(cfg: Record<string, unknown> | null): Database {
  return {
    select: () => {
      let tableName = "";
      const builder: Record<string, unknown> = {
        from: (table: unknown) => {
          tableName = getTableName(table as never);
          return builder;
        },
        where: () => builder,
        limit: () => builder,
        then: (resolve: (v: unknown) => unknown) => {
          if (tableName === "team_smtp_configs") {
            return Promise.resolve(cfg ? [cfg] : []).then(resolve);
          }
          return Promise.resolve([]).then(resolve);
        },
      };
      return builder;
    },
  } as unknown as Database;
}

const fallbackProvider: EmailProvider = {
  name: "smtp",
  send: vi.fn(async () => ({ providerId: "fallback-id" })),
  createDomain: vi.fn(async () => []),
  getDomainStatus: vi.fn(async () => "verified"),
};

describe("AES-256-GCM secret encryption & BYO-SMTP resolution", () => {
  const originalFallbackEnv = process.env.ALLOW_GLOBAL_SMTP_FALLBACK;
  const originalKeyEnv = process.env.ENCRYPTION_KEY;
  const originalPrivateSmtpEnv = process.env.ALLOW_PRIVATE_SMTP;

  afterEach(() => {
    process.env.ALLOW_GLOBAL_SMTP_FALLBACK = originalFallbackEnv;
    process.env.ENCRYPTION_KEY = originalKeyEnv;
    process.env.ALLOW_PRIVATE_SMTP = originalPrivateSmtpEnv;
  });

  it("encrypts and decrypts secrets round-trip", () => {
    const key = crypto.randomBytes(32).toString("hex");
    const secret = "super-secret-smtp-password-!@#";
    const encrypted = encryptSecret(secret, key);

    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(encrypted).not.toContain(secret);
    expect(decryptSecret(encrypted, key)).toBe(secret);
  });

  it("rejects wrong key and tampered ciphertext", () => {
    const keyA = crypto.randomBytes(32).toString("hex");
    const keyB = crypto.randomBytes(32).toString("hex");
    const encrypted = encryptSecret("my-smtp-key", keyA);

    expect(() => decryptSecret(encrypted, keyB)).toThrow();

    const parts = encrypted.split(":");
    const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:${parts[3]!.slice(0, -2)}00`;
    expect(() => decryptSecret(tampered, keyA)).toThrow();
  });

  it("blocks private/loopback BYO-SMTP hosts unless ALLOW_PRIVATE_SMTP=true", async () => {
    const key = crypto.randomBytes(32).toString("hex");
    process.env.ENCRYPTION_KEY = key;
    process.env.ALLOW_PRIVATE_SMTP = "false";

    for (const host of ["localhost", "127.0.0.1", "169.254.169.254", "10.0.0.5"]) {
      const db = createSmtpMockDb({
        teamId: "11111111-1111-4111-8111-111111111111",
        host,
        port: 25,
        secure: false,
        username: "",
        encryptedPass: "",
      });
      await expect(
        resolveTeamEmailProvider(
          db,
          fallbackProvider,
          "11111111-1111-4111-8111-111111111111",
        ),
      ).rejects.toThrow(/localhost|blocked/i);
    }

    process.env.ALLOW_PRIVATE_SMTP = "true";
    const localDb = createSmtpMockDb({
      teamId: "11111111-1111-4111-8111-111111111111",
      host: "127.0.0.1",
      port: 1025,
      secure: false,
      username: "",
      encryptedPass: "",
    });
    const local = await resolveTeamEmailProvider(
      localDb,
      fallbackProvider,
      "11111111-1111-4111-8111-111111111111",
    );
    expect(local.providerLabel).toBe("smtp:127.0.0.1");
    local.close?.();
  });

  it("uses team BYO-SMTP config when present", async () => {
    const key = crypto.randomBytes(32).toString("hex");
    process.env.ENCRYPTION_KEY = key;
    process.env.ALLOW_GLOBAL_SMTP_FALLBACK = "false";
    process.env.ALLOW_PRIVATE_SMTP = "false";

    const db = createSmtpMockDb({
      teamId: "11111111-1111-4111-8111-111111111111",
      host: "93.184.216.34",
      port: 587,
      secure: false,
      username: "user@example.com",
      encryptedPass: encryptSecret("brevo-pass", key),
    });

    const resolved = await resolveTeamEmailProvider(
      db,
      fallbackProvider,
      "11111111-1111-4111-8111-111111111111",
    );

    expect(resolved.providerLabel).toBe("smtp:93.184.216.34");
    expect(resolved.provider).not.toBe(fallbackProvider);
    resolved.close?.();
  });

  it("falls back to global provider when allowed, and throws when disallowed", async () => {
    const db = createSmtpMockDb(null);

    process.env.ALLOW_GLOBAL_SMTP_FALLBACK = "true";
    const fallback = await resolveTeamEmailProvider(db, fallbackProvider, "team-1");
    expect(fallback.provider).toBe(fallbackProvider);

    process.env.ALLOW_GLOBAL_SMTP_FALLBACK = "false";
    await expect(
      resolveTeamEmailProvider(db, fallbackProvider, "team-1"),
    ).rejects.toThrow(/No SMTP relay configured/);
  });
});
