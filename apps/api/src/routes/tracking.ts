import { and, emailEvents, emails, eq, gt, trackedLinks } from "@dispatchr/db";
import type { Database } from "@dispatchr/db";
import { Hono, type Context } from "hono";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPEN_DEDUP_WINDOW_MS = 60 * 1000;

// 1x1 transparent GIF
const TRANSPARENT_GIF = Buffer.from(
  "R0lGODlhAQABAPAAAAAAAAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==",
  "base64",
);

function getClientIp(headers: Headers): string | null {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || null;
  return headers.get("x-real-ip");
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

async function handleOpenPixel(c: Context, db: Database): Promise<Response> {
  const rawId = (c.req.param("id") ?? "").replace(/\.gif$/i, "");
  if (UUID_REGEX.test(rawId)) {
    const [email] = await db
      .select({ id: emails.id })
      .from(emails)
      .where(eq(emails.id, rawId))
      .limit(1);

    if (email) {
      const cutoff = new Date(Date.now() - OPEN_DEDUP_WINDOW_MS);
      const [recentOpen] = await db
        .select({ id: emailEvents.id })
        .from(emailEvents)
        .where(
          and(
            eq(emailEvents.emailId, email.id),
            eq(emailEvents.type, "opened"),
            gt(emailEvents.createdAt, cutoff),
          ),
        )
        .limit(1);

      if (!recentOpen) {
        await db.insert(emailEvents).values({
          emailId: email.id,
          type: "opened",
          recipient: null,
          payload: {
            approximate: true,
            user_agent: c.req.header("user-agent") ?? null,
            ip: getClientIp(c.req.raw.headers),
          },
        });
      }
    }
  }

  return new Response(TRANSPARENT_GIF, {
    status: 200,
    headers: {
      "content-type": "image/gif",
      "content-length": String(TRANSPARENT_GIF.length),
      "cache-control": "no-store, no-cache, must-revalidate, private, max-age=0",
      "pragma": "no-cache",
    },
  });
}

export function createTrackingRouter(db: Database) {
  const app = new Hono();

  // Matches both /t/o/:id.gif and /t/o/:id (handleOpenPixel strips trailing .gif).
  app.get("/o/:id", (c) => handleOpenPixel(c, db));

  app.get("/c/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID_REGEX.test(id)) {
      return c.text("Not found", 404);
    }

    const [link] = await db
      .select()
      .from(trackedLinks)
      .where(eq(trackedLinks.id, id))
      .limit(1);

    if (!link) {
      return c.text("Not found", 404);
    }

    if (!isHttpUrl(link.url)) {
      return c.text("Invalid redirect target", 400);
    }

    await db.insert(emailEvents).values({
      emailId: link.emailId,
      type: "clicked",
      recipient: null,
      payload: {
        url: link.url,
        link_id: link.id,
      },
    });

    return c.redirect(link.url, 302);
  });

  return app;
}
