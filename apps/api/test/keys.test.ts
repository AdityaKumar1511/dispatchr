import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { encodeBase62, generateApiKey, hashApiKey } from "../src/lib/keys.js";

describe("API key generation and SHA-256 hashing", () => {
  it("generates an re_ key with 32 random bytes base62-encoded and an 8-char prefix", () => {
    const generated = generateApiKey();

    expect(generated.plaintext).toMatch(/^re_[0-9A-Za-z]{43}$/);
    expect(generated.prefix).toBe(generated.plaintext.slice(0, 8));
    expect(generated.prefix.length).toBe(8);
    expect(generated.prefix.startsWith("re_")).toBe(true);

    const expectedHash = crypto
      .createHash("sha256")
      .update(generated.plaintext)
      .digest("hex");
    expect(generated.keyHash).toBe(expectedHash);
    expect(generated.keyHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("hashes keys deterministically via hashApiKey", () => {
    const sample = "re_0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefg";
    const expected = crypto.createHash("sha256").update(sample).digest("hex");

    expect(hashApiKey(sample)).toBe(expected);
    expect(hashApiKey(sample)).toBe(hashApiKey(sample));
    expect(hashApiKey(`${sample}x`)).not.toBe(expected);
  });

  it("encodes zero and max 32-byte buffers to fixed 43-char base62 strings", () => {
    expect(encodeBase62(Buffer.alloc(32, 0))).toBe("0".repeat(43));
    expect(encodeBase62(Buffer.alloc(32, 0xff))).toMatch(/^[0-9A-Za-z]{43}$/);
  });

  it("produces unique keys on consecutive calls", () => {
    const first = generateApiKey();
    const second = generateApiKey();

    expect(first.plaintext).not.toBe(second.plaintext);
    expect(first.keyHash).not.toBe(second.keyHash);
  });
});
