import { randomUUID } from "node:crypto";

export interface TrackedLinkRecord {
  id: string;
  url: string;
}

const HREF_ATTR_REGEX = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;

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

  const rewritten = html.replace(
    HREF_ATTR_REGEX,
    (match: string, dq?: string, sq?: string, uq?: string) => {
      const raw = dq ?? sq ?? uq ?? "";
      if (!isTrackableHttpUrl(raw)) return match;

      const id = randomUUID();
      links.push({ id, url: raw });
      const tracked = `${base}/t/c/${id}`;

      if (dq !== undefined) return `href="${tracked}"`;
      if (sq !== undefined) return `href='${tracked}'`;
      return `href=${tracked}`;
    },
  );

  return { html: rewritten, links };
}
