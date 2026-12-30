import {
  and,
  apiKeys,
  domains,
  emails,
  eq,
  gte,
  sql,
  suppressions,
} from "@dispatchr/db";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getDashboardContext } from "@/lib/session";

export async function GET() {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const teamId = ctx.team.id;

  const startDate = new Date();
  startDate.setUTCHours(0, 0, 0, 0);
  startDate.setUTCDate(startDate.getUTCDate() - 6);

  const [statusRows, dailyRows, domainCountRows, keyCountRows, supCountRows] =
    await Promise.all([
      db
        .select({
          status: emails.status,
          count: sql<number>`count(*)::int`,
        })
        .from(emails)
        .where(eq(emails.teamId, teamId))
        .groupBy(emails.status),
      db
        .select({
          day: sql<string>`to_char(date_trunc('day', ${emails.createdAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`,
          status: emails.status,
          count: sql<number>`count(*)::int`,
        })
        .from(emails)
        .where(and(eq(emails.teamId, teamId), gte(emails.createdAt, startDate)))
        .groupBy(
          sql`date_trunc('day', ${emails.createdAt} AT TIME ZONE 'UTC')`,
          emails.status,
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(domains)
        .where(eq(domains.teamId, teamId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(apiKeys)
        .where(eq(apiKeys.teamId, teamId)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(suppressions)
        .where(eq(suppressions.teamId, teamId)),
    ]);

  const counts: Record<string, number> = {
    total: 0,
    queued: 0,
    sent: 0,
    delivered: 0,
    bounced: 0,
    complained: 0,
    failed: 0,
    suppressed: 0,
    canceled: 0,
    uncertain: 0,
  };

  for (const row of statusRows) {
    counts[row.status] = row.count;
    counts.total = (counts.total ?? 0) + row.count;
  }

  const dayMap = new Map<
    string,
    { date: string; label: string; sent: number; failed: number; suppressed: number; queued: number; total: number }
  >();

  for (let i = 0; i < 7; i++) {
    const d = new Date(startDate);
    d.setUTCDate(startDate.getUTCDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    dayMap.set(iso, {
      date: iso,
      label,
      sent: 0,
      failed: 0,
      suppressed: 0,
      queued: 0,
      total: 0,
    });
  }

  for (const row of dailyRows) {
    const bucket = dayMap.get(row.day);
    if (!bucket) continue;
    bucket.total += row.count;
    if (row.status === "sent" || row.status === "delivered") {
      bucket.sent += row.count;
    } else if (row.status === "failed" || row.status === "bounced" || row.status === "complained") {
      bucket.failed += row.count;
    } else if (row.status === "suppressed") {
      bucket.suppressed += row.count;
    } else if (row.status === "queued" || row.status === "uncertain") {
      bucket.queued += row.count;
    }
  }

  return NextResponse.json({
    counts,
    series: Array.from(dayMap.values()),
    resources: {
      domains: domainCountRows[0]?.count ?? 0,
      apiKeys: keyCountRows[0]?.count ?? 0,
      suppressions: supCountRows[0]?.count ?? 0,
    },
    provider: process.env.PROVIDER ?? "smtp",
  });
}
