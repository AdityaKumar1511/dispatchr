import { rotateWebhookSecret } from "@dispatchr/webhooks";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getDashboardContext } from "@/lib/session";
import { webhookErrorResponse } from "@/lib/webhook-errors";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  try {
    const { endpoint, secret } = await rotateWebhookSecret(
      db,
      ctx.team.id,
      id,
    );
    return NextResponse.json({ ...endpoint, secret });
  } catch (err) {
    return webhookErrorResponse(err);
  }
}
