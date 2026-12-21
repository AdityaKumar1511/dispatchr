import { describe, expect, it, vi } from "vitest";
import {
  assertSafeWebhookUrl,
  isBlockedIpAddress,
  parseWebhookUrl,
  postWebhook,
  type PinnedWebhookRequest,
  type WebhookResolver,
  WebhookSsrfError,
} from "../src/ssrf.js";

function resolverFor(map: Record<string, string[]>): WebhookResolver {
  return async (hostname) =>
    (map[hostname] ?? []).map((address) => ({
      address,
      family: address.includes(":") ? (6 as const) : (4 as const),
    }));
}

describe("webhook SSRF protection", () => {
  it("blocks private, loopback, link-local, and IPv6-local addresses", () => {
    const blocked = [
      "0.0.0.0",
      "10.0.0.1",
      "100.64.0.1",
      "127.0.0.1",
      "169.254.169.254",
      "172.16.0.1",
      "192.0.0.1",
      "192.168.1.1",
      "198.18.0.1",
      "224.0.0.1",
      "::",
      "::1",
      "fc00::1",
      "fd00::1",
      "fe80::1",
      "2001:db8::1",
      "::ffff:127.0.0.1",
      "not-an-ip",
    ];

    for (const address of blocked) {
      expect(isBlockedIpAddress(address), address).toBe(true);
    }
  });

  it("allows public IPv4 and IPv6 addresses", () => {
    expect(isBlockedIpAddress("93.184.216.34")).toBe(false);
    expect(isBlockedIpAddress("2606:4700:4700::1111")).toBe(false);
    expect(isBlockedIpAddress("8.8.8.8")).toBe(false);
  });

  it("rejects non-http(s) URLs, credentials, and missing hosts", () => {
    expect(() => parseWebhookUrl("file:///etc/passwd")).toThrow(
      WebhookSsrfError,
    );
    expect(() => parseWebhookUrl("ftp://example.com/hook")).toThrow(
      WebhookSsrfError,
    );
    expect(() => parseWebhookUrl("https://user:pass@example.com/hook")).toThrow(
      WebhookSsrfError,
    );
  });

  it("rejects a host that resolves to a private address", async () => {
    const resolve = resolverFor({ "evil.example.com": ["169.254.169.254"] });

    await expect(
      assertSafeWebhookUrl("https://evil.example.com/hook", { resolve }),
    ).rejects.toMatchObject({ code: "private_webhook_url", statusCode: 403 });
  });

  it("rejects a host when any resolved address is private", async () => {
    const resolve = resolverFor({
      "mixed.example.com": ["93.184.216.34", "10.0.0.5"],
    });

    await expect(
      assertSafeWebhookUrl("https://mixed.example.com/hook", { resolve }),
    ).rejects.toMatchObject({ code: "private_webhook_url" });
  });

  it("pins the resolved public address", async () => {
    const resolve = resolverFor({ "public.example.com": ["93.184.216.34"] });
    const check = await assertSafeWebhookUrl(
      "https://public.example.com/hook",
      { resolve },
    );

    expect(check.host).toBe("public.example.com");
    expect(check.pinnedAddress.address).toBe("93.184.216.34");
  });

  it("allows private addresses only when ALLOW_PRIVATE_WEBHOOKS=true", async () => {
    const resolve = resolverFor({ "localhost.test": ["127.0.0.1"] });

    const check = await assertSafeWebhookUrl("http://localhost.test/hook", {
      resolve,
      allowPrivate: true,
    });
    expect(check.pinnedAddress.address).toBe("127.0.0.1");
  });

  it("revalidates redirect targets and blocks redirects to private IPs", async () => {
    const resolve = resolverFor({
      "public.example.com": ["93.184.216.34"],
      "private.example.com": ["127.0.0.1"],
    });
    const request: PinnedWebhookRequest = vi.fn(async (check) => {
      if (check.host === "public.example.com") {
        return {
          statusCode: 302,
          body: "",
          headers: { location: "http://private.example.com/secret" },
        };
      }
      throw new Error("private target should never be requested");
    });

    await expect(
      postWebhook("https://public.example.com/hook", "{}", {}, {
        resolve,
        request,
      }),
    ).rejects.toMatchObject({ code: "private_webhook_url" });

    expect(request).toHaveBeenCalledTimes(1);
  });

  it("follows a safe redirect and pins each hop", async () => {
    const resolve = resolverFor({
      "first.example.com": ["93.184.216.34"],
      "second.example.com": ["8.8.8.8"],
    });
    const seen: string[] = [];
    const request: PinnedWebhookRequest = async (check) => {
      seen.push(check.pinnedAddress.address);
      if (check.host === "first.example.com") {
        return {
          statusCode: 307,
          body: "",
          headers: { location: "https://second.example.com/final" },
        };
      }
      return { statusCode: 200, body: "ok", headers: {} };
    };

    const response = await postWebhook(
      "https://first.example.com/hook",
      "{}",
      {},
      { resolve, request },
    );

    expect(response.statusCode).toBe(200);
    expect(seen).toEqual(["93.184.216.34", "8.8.8.8"]);
  });
});
