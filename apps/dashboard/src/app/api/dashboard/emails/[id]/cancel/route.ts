import { and, eq } from "@dispatchr/db";
import { emailEvents, emails } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getDashboardContext } from "@/lib/session";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();
  const [email] = await db
    .select()
    .from(emails)
    .where(and(eq(emails.id, id), eq(emails.teamId, ctx.team.id)))
    .limit(1);

  if (!email) {
    return NextResponse.json({ error: "Email not found." }, { status: 404 });
  }
  if (email.status !== "queued" || !email.scheduledAt) {
    return NextResponse.json(
      { error: "Only scheduled emails that are still queued can be canceled." },
      { status: 409 },
    );
  }

  let canceled = false;
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(emails)
      .set({ status: "canceled", lastError: "Canceled by user." })
      .where(and(eq(emails.id, id), eq(emails.teamId, ctx.team.id), eq(emails.status, "queued")))
      .returning({ id: emails.id });
    if (!updated) return;
    canceled = true;
    await tx.insert(emailEvents).values({
      emailId: id,
      type: "canceled",
      recipient: email.to[0] ?? null,
      payload: { canceled_at: new Date().toISOString() },
    });
  });

  if (!canceled) {
    return NextResponse.json(
      { error: "Only scheduled emails that are still queued can be canceled." },
      { status: 409 },
    );
  }

  return NextResponse.json({ id, status: "canceled" });
}
