import { and, asc, emailEvents, emails, eq } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getDashboardContext } from "@/lib/session";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Email not found." }, { status: 404 });
  }

  const db = getDb();
  const [email] = await db
    .select()
    .from(emails)
    .where(and(eq(emails.id, id), eq(emails.teamId, ctx.team.id)))
    .limit(1);

  if (!email) {
    return NextResponse.json({ error: "Email not found." }, { status: 404 });
  }

  const events = await db
    .select()
    .from(emailEvents)
    .where(eq(emailEvents.emailId, email.id))
    .orderBy(asc(emailEvents.createdAt));

  return NextResponse.json({
    id: email.id,
    from: email.from,
    to: email.to,
    cc: email.cc,
    bcc: email.bcc,
    replyTo: email.replyTo,
    subject: email.subject,
    html: email.html,
    text: email.text,
    headers: email.headers,
    tags: email.tags,
    attachments: email.attachments?.map((a) => ({
      filename: a.filename,
      contentType: a.contentType ?? "application/octet-stream",
    })),
    status: email.status,
    providerId: email.providerId,
    messageId: email.messageId,
    scheduledAt: email.scheduledAt ? email.scheduledAt.toISOString() : null,
    lastError: email.lastError,
    createdAt: email.createdAt.toISOString(),
    events: events.map((ev) => ({
      id: ev.id,
      type: ev.type,
      recipient: ev.recipient,
      payload: ev.payload,
      createdAt: ev.createdAt.toISOString(),
    })),
  });
}
