import {
  deleteWebhookEndpoint,
  updateWebhookEndpoint,
} from "@dispatchr/webhooks";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getDashboardContext } from "@/lib/session";
import { webhookErrorResponse } from "@/lib/webhook-errors";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { id } = await context.params;
  const db = getDb();

  try {
    const endpoint = await updateWebhookEndpoint(db, ctx.team.id, id, body);
    return NextResponse.json(endpoint);
  } catch (err) {
    return webhookErrorResponse(err);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();

  try {
    await deleteWebhookEndpoint(db, ctx.team.id, id);
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return webhookErrorResponse(err);
  }
}
