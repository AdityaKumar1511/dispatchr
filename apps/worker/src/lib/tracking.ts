import { randomUUID } from "node:crypto";

export interface TrackedLinkRecord {
  id: string;
  url: string;
}

const HREF_ATTR_REGEX = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
const SKIP_OR_TAG_REGEX =
  /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>|<pre\b[^>]*>[\s\S]*?<\/pre\s*>|<code\b[^>]*>[\s\S]*?<\/code\s*>|<[a-zA-Z][^>]*>/gi;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeHtmlEntities(value: string): string {
  return value.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g,
    (match, entity: string) => {
      const lower = entity.toLowerCase();
      if (lower in NAMED_ENTITIES) return NAMED_ENTITIES[lower]!;
      if (lower.startsWith("#x")) {
        const code = Number.parseInt(lower.slice(2), 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      if (lower.startsWith("#")) {
        const code = Number.parseInt(lower.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      return match;
    },
  );
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

function isTrackableHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function injectOpenPixel(
  html: string,
  baseUrl: string,
  emailId: string,
): string {
  const src = `${normalizeBaseUrl(baseUrl)}/t/o/${emailId}.gif`;
  const pixel = `<img src="${src}" alt="" width="1" height="1" style="display:none;width:1px;height:1px;border:0;opacity:0;" />`;

  if (/<\/body\s*>/i.test(html)) {
    return html.replace(/<\/body\s*>/i, `${pixel}</body>`);
  }
  return `${html}${pixel}`;
}

export function rewriteTrackedLinks(
  html: string,
  baseUrl: string,
): { html: string; links: TrackedLinkRecord[] } {
  const links: TrackedLinkRecord[] = [];
  const base = normalizeBaseUrl(baseUrl);

  const rewritten = html.replace(SKIP_OR_TAG_REGEX, (segment: string) => {
    // Only rewrite href attributes on real <a> / <area> opening tags outside comments/script/style/pre/code.
    if (!/^<(?:a|area)\b/i.test(segment)) {
      return segment;
    }

    return segment.replace(
      HREF_ATTR_REGEX,
      (match: string, dq?: string, sq?: string, uq?: string) => {
        const raw = dq ?? sq ?? uq ?? "";
        const decoded = decodeHtmlEntities(raw).trim();
        if (!isTrackableHttpUrl(decoded)) return match;

        const id = randomUUID();
        links.push({ id, url: decoded });
        const tracked = `${base}/t/c/${id}`;

        if (dq !== undefined) return `href="${tracked}"`;
        if (sq !== undefined) return `href='${tracked}'`;
        return `href=${tracked}`;
      },
    );
  });

  return { html: rewritten, links };
}
