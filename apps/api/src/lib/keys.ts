import crypto from "node:crypto";

const BASE62_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export function encodeBase62(bytes: Buffer): string {
  let num = BigInt(`0x${bytes.toString("hex")}`);
  if (num === 0n) {
    return "0".repeat(43);
  }

  let out = "";
  while (num > 0n) {
    out = BASE62_ALPHABET[Number(num % 62n)] + out;
    num /= 62n;
  }

  return out.padStart(43, "0");
}

export function hashApiKey(plaintext: string): string {
  return crypto.createHash("sha256").update(plaintext).digest("hex");
}

export interface GeneratedApiKey {
  plaintext: string;
  keyHash: string;
  prefix: string;
}

export function generateApiKey(): GeneratedApiKey {
  const randomBytes = crypto.randomBytes(32);
  const plaintext = `re_${encodeBase62(randomBytes)}`;
  const keyHash = hashApiKey(plaintext);
  const prefix = plaintext.slice(0, 8);

  return {
    plaintext,
    keyHash,
    prefix,
  };
}
