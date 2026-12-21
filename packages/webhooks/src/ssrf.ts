import dns from "node:dns";
import http, { type IncomingHttpHeaders } from "node:http";
import https from "node:https";
import net, { type LookupFunction } from "node:net";
import {
  WEBHOOK_MAX_REDIRECTS,
  WEBHOOK_MAX_RESPONSE_BYTES,
  WEBHOOK_REQUEST_TIMEOUT_MS,
} from "./constants.js";

export class WebhookSsrfError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "WebhookSsrfError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface WebhookAddress {
  address: string;
  family: 4 | 6;
}

export type WebhookResolver = (hostname: string) => Promise<WebhookAddress[]>;

export const defaultWebhookResolver: WebhookResolver = async (hostname) => {
  const results = await dns.promises.lookup(hostname, {
    all: true,
    verbatim: true,
  });
  return results.map((result) => ({
    address: result.address,
    family: result.family === 4 ? 4 : 6,
  }));
};

export interface WebhookUrlCheck {
  url: URL;
  host: string;
  addresses: WebhookAddress[];
  pinnedAddress: WebhookAddress;
}

export interface WebhookResponse {
  statusCode: number;
  body: string;
  headers: IncomingHttpHeaders;
}

export type PinnedWebhookRequest = (
  check: WebhookUrlCheck,
  rawBody: string,
  headers: Record<string, string>,
) => Promise<WebhookResponse>;

export interface PostWebhookOptions {
  allowPrivate?: boolean;
  resolve?: WebhookResolver;
  request?: PinnedWebhookRequest;
}

function stripHostBrackets(hostname: string): string {
  return hostname.replace(/^\[/, "").replace(/\]$/, "");
}

export function parseWebhookUrl(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new WebhookSsrfError(
      422,
      "invalid_webhook_url",
      "url must be a valid absolute URL.",
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new WebhookSsrfError(
      422,
      "invalid_webhook_url",
      "Only http and https webhook URLs are allowed.",
    );
  }

  if (url.username || url.password) {
    throw new WebhookSsrfError(
      422,
      "invalid_webhook_url",
      "Webhook URLs must not contain credentials.",
    );
  }

  if (!stripHostBrackets(url.hostname)) {
    throw new WebhookSsrfError(
      422,
      "invalid_webhook_url",
      "Webhook URL must contain a hostname.",
    );
  }

  return url;
}

function inIpv4Range(address: number, network: number, mask: number): boolean {
  return ((address & mask) >>> 0) === ((network & mask) >>> 0);
}

export function isBlockedIpv4(address: string): boolean {
  const parts = address.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return true;
  }

  const [a = 0, b = 0, c = 0, d = 0] = parts;
  const ip = (((a << 24) >>> 0) + (b << 16) + (c << 8) + d) >>> 0;

  return (
    inIpv4Range(ip, 0x00000000, 0xff000000) || // 0.0.0.0/8
    inIpv4Range(ip, 0x0a000000, 0xff000000) || // 10.0.0.0/8
    inIpv4Range(ip, 0x64400000, 0xffc00000) || // 100.64.0.0/10
    inIpv4Range(ip, 0x7f000000, 0xff000000) || // 127.0.0.0/8
    inIpv4Range(ip, 0xa9fe0000, 0xffff0000) || // 169.254.0.0/16
    inIpv4Range(ip, 0xac100000, 0xfff00000) || // 172.16.0.0/12
    inIpv4Range(ip, 0xc0000000, 0xffffff00) || // 192.0.0.0/24
    inIpv4Range(ip, 0xc0a80000, 0xffff0000) || // 192.168.0.0/16
    inIpv4Range(ip, 0xc6120000, 0xfffe0000) || // 198.18.0.0/15
    inIpv4Range(ip, 0xe0000000, 0xf0000000) || // multicast
    inIpv4Range(ip, 0xf0000000, 0xf0000000) // reserved/broadcast
  );
}

function normalizeIpv4MappedAddress(address: string): string {
  const value = address.toLowerCase().replace(/^\[/, "").replace(/\]$/, "");
  if (!value.includes(".")) {
    return value;
  }

  const lastColon = value.lastIndexOf(":");
  if (lastColon === -1) {
    return value;
  }

  const tail = value.slice(lastColon + 1);
  const parts = tail.split(".").map((part) => Number(part));
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return value;
  }

  const [a = 0, b = 0, c = 0, d = 0] = parts;
  const high = ((a << 8) | b).toString(16);
  const low = ((c << 8) | d).toString(16);
  return `${value.slice(0, lastColon + 1)}${high}:${low}`;
}

function expandIpv6(address: string): number[] | null {
  const value = normalizeIpv4MappedAddress(address);
  const halves = value.split("::");
  if (halves.length > 2) {
    return null;
  }

  const parsePart = (part: string): number[] | null => {
    if (part === "") {
      return [];
    }
    const groups: number[] = [];
    for (const group of part.split(":")) {
      if (!/^[0-9a-f]{1,4}$/.test(group)) {
        return null;
      }
      groups.push(Number.parseInt(group, 16));
    }
    return groups;
  };

  const first = parsePart(halves[0] ?? "");
  const second = halves.length === 2 ? parsePart(halves[1] ?? "") : [];
  if (!first || second === null) {
    return null;
  }

  const missing = 8 - first.length - second.length;
  if (missing < 0) {
    return null;
  }

  return [...first, ...Array<number>(missing).fill(0), ...second];
}

export function isBlockedIpv6(address: string): boolean {
  const groups = expandIpv6(address);
  if (!groups) {
    return true;
  }

  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] =
    groups;

  if (groups.every((group) => group === 0)) {
    return true; // ::
  }

  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g7 === 1) {
    return true; // ::1
  }

  if ((g0 & 0xfe00) === 0xfc00) {
    return true; // fc00::/7
  }

  if ((g0 & 0xffc0) === 0xfe80) {
    return true; // fe80::/10
  }

  if (g0 === 0x2001 && g1 === 0x0db8) {
    return true; // 2001:db8::/32
  }

  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    return isBlockedIpv4(`${g6 >> 8}.${g6 & 0xff}.${g7 >> 8}.${g7 & 0xff}`);
  }

  return false;
}

export function isBlockedIpAddress(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) {
    return isBlockedIpv4(address);
  }
  if (family === 6) {
    return isBlockedIpv6(address);
  }
  return true;
}

export async function assertSafeWebhookUrl(
  rawUrl: string,
  options: { allowPrivate?: boolean; resolve?: WebhookResolver } = {},
): Promise<WebhookUrlCheck> {
  const url = parseWebhookUrl(rawUrl);
  const host = stripHostBrackets(url.hostname);
  const resolver = options.resolve ?? defaultWebhookResolver;

  let addresses: WebhookAddress[];
  try {
    addresses = await resolver(host);
  } catch {
    throw new WebhookSsrfError(
      502,
      "webhook_dns_error",
      `Could not resolve webhook host "${host}".`,
    );
  }

  if (!addresses.length) {
    throw new WebhookSsrfError(
      502,
      "webhook_dns_error",
      `Webhook host "${host}" has no DNS records.`,
    );
  }

  if (!options.allowPrivate) {
    const blocked = addresses.find((address) =>
      isBlockedIpAddress(address.address),
    );
    if (blocked) {
      throw new WebhookSsrfError(
        403,
        "private_webhook_url",
        `Webhook host resolves to a blocked address (${blocked.address}).`,
      );
    }
  }

  const pinnedAddress = addresses[0];
  if (!pinnedAddress) {
    throw new WebhookSsrfError(
      502,
      "webhook_dns_error",
      `Webhook host "${host}" has no usable DNS records.`,
    );
  }

  return { url, host, addresses, pinnedAddress };
}

async function sendPinnedRequest(
  check: WebhookUrlCheck,
  rawBody: string,
  headers: Record<string, string>,
): Promise<WebhookResponse> {
  return new Promise<WebhookResponse>((resolve, reject) => {
    const port = check.url.port ? Number(check.url.port) : undefined;
    const lookup: LookupFunction = (_hostname, _options, callback) => {
      callback(null, check.pinnedAddress.address, check.pinnedAddress.family);
    };
    const baseOptions = {
      hostname: check.host,
      ...(port ? { port } : {}),
      method: "POST",
      path: `${check.url.pathname}${check.url.search}`,
      headers,
      lookup,
    };

    const onResponse = (response: import("node:http").IncomingMessage) => {
      const chunks: Buffer[] = [];
      let bytes = 0;

      response.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > WEBHOOK_MAX_RESPONSE_BYTES) {
          response.destroy(
            new Error("Webhook response exceeded the maximum allowed size."),
          );
          return;
        }
        chunks.push(chunk);
      });

      response.on("end", () => {
        resolve({
          statusCode: response.statusCode ?? 0,
          body: Buffer.concat(chunks).toString("utf8"),
          headers: response.headers,
        });
      });

      response.on("error", reject);
    };

    const request =
      check.url.protocol === "https:"
        ? https.request({ ...baseOptions, servername: check.host }, onResponse)
        : http.request(baseOptions, onResponse);

    request.on("error", reject);
    request.setTimeout(WEBHOOK_REQUEST_TIMEOUT_MS, () => {
      request.destroy(new Error("Webhook request timed out."));
    });

    request.write(rawBody);
    request.end();
  });
}

export async function postWebhook(
  rawUrl: string,
  rawBody: string,
  headers: Record<string, string>,
  options: PostWebhookOptions = {},
): Promise<WebhookResponse> {
  const allowPrivate =
    options.allowPrivate ?? process.env.ALLOW_PRIVATE_WEBHOOKS === "true";
  const request = options.request ?? sendPinnedRequest;

  let currentUrl = rawUrl;
  for (let hop = 0; hop <= WEBHOOK_MAX_REDIRECTS; hop++) {
    const check = await assertSafeWebhookUrl(currentUrl, {
      allowPrivate,
      resolve: options.resolve,
    });

    const response = await request(check, rawBody, headers);
    const isRedirect =
      response.statusCode >= 300 &&
      response.statusCode < 400 &&
      typeof response.headers.location === "string";

    if (!isRedirect) {
      return response;
    }

    if (hop === WEBHOOK_MAX_REDIRECTS) {
      throw new WebhookSsrfError(
        502,
        "too_many_redirects",
        "Webhook endpoint redirected too many times.",
      );
    }

    currentUrl = new URL(response.headers.location ?? "", check.url).toString();
  }

  throw new WebhookSsrfError(
    502,
    "too_many_redirects",
    "Webhook endpoint redirected too many times.",
  );
}
