import { and, desc, domains, emails, eq, gte, lte, sql } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getDashboardContext } from "@/lib/session";

const VALID_STATUSES = new Set([
  "queued",
  "sent",
  "delivered",
  "bounced",
  "complained",
  "failed",
  "suppressed",
  "canceled",
  "uncertain",
]);

export async function GET(request: NextRequest) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q")?.trim() ?? "";
  const status = searchParams.get("status")?.trim() ?? "";
  const recipient = searchParams.get("recipient")?.trim() ?? "";
  const dateFrom = searchParams.get("dateFrom")?.trim() ?? "";
  const dateTo = searchParams.get("dateTo")?.trim() ?? "";
  const limit = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit") ?? 50) || 50),
  );
  const offset = Math.max(0, Number(searchParams.get("offset") ?? 0) || 0);

  const conditions = [eq(emails.teamId, ctx.team.id)];

  if (status && status !== "all" && VALID_STATUSES.has(status)) {
    conditions.push(
      eq(
        emails.status,
        status as
          | "queued"
          | "sent"
          | "delivered"
          | "bounced"
          | "complained"
          | "failed"
          | "suppressed"
          | "canceled"
          | "uncertain",
      ),
    );
  }

  if (q) {
    const pattern = `%${q}%`;
    conditions.push(
      sql`(${emails.subject} ILIKE ${pattern} OR ${emails.from} ILIKE ${pattern} OR array_to_string(${emails.to}, ',') ILIKE ${pattern})`,
    );
  }

  if (recipient) {
    const pattern = `%${recipient}%`;
    conditions.push(
      sql`(array_to_string(${emails.to}, ',') ILIKE ${pattern} OR COALESCE(array_to_string(${emails.cc}, ','), '') ILIKE ${pattern} OR COALESCE(array_to_string(${emails.bcc}, ','), '') ILIKE ${pattern})`,
    );
  }

  if (dateFrom) {
    const parsedFrom = new Date(dateFrom);
    if (!Number.isNaN(parsedFrom.getTime())) {
      conditions.push(gte(emails.createdAt, parsedFrom));
    }
  }

  if (dateTo) {
    const parsedTo = new Date(dateTo);
    if (!Number.isNaN(parsedTo.getTime())) {
      parsedTo.setUTCHours(23, 59, 59, 999);
      conditions.push(lte(emails.createdAt, parsedTo));
    }
  }

  const db = getDb();
  const whereExpr = and(...conditions);

  const [rows, countRows, teamDomains] = await Promise.all([
    db
      .select()
      .from(emails)
      .where(whereExpr)
      .orderBy(desc(emails.createdAt), desc(emails.id))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(emails)
      .where(whereExpr),
    db
      .select({
        id: domains.id,
        name: domains.name,
        status: domains.status,
      })
      .from(domains)
      .where(eq(domains.teamId, ctx.team.id)),
  ]);

  return NextResponse.json({
    data: rows.map((row) => ({
      id: row.id,
      from: row.from,
      to: row.to,
      cc: row.cc,
      bcc: row.bcc,
      replyTo: row.replyTo,
      subject: row.subject,
      status: row.status,
      providerId: row.providerId,
      messageId: row.messageId,
      lastError: row.lastError,
      scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    })),
    total: countRows[0]?.count ?? 0,
    domains: teamDomains,
    serverTime: new Date().toISOString(),
  });
}
