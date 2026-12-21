import { resendWebhookDelivery } from "@dispatchr/webhooks";
import { NextResponse } from "next/server";
import { getBoss } from "@/lib/boss";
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
  const boss = await getBoss();

  try {
    const delivery = await resendWebhookDelivery(db, boss, ctx.team.id, id);
    return NextResponse.json(delivery, { status: 201 });
  } catch (err) {
    return webhookErrorResponse(err);
  }
}
