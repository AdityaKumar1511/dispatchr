import {
  createWebhookEndpoint,
  listWebhookDeliveries,
  listWebhookEndpoints,
} from "@dispatchr/webhooks";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { canManageWorkspace } from "@/lib/guards";
import { getDashboardContext } from "@/lib/session";
import { webhookErrorResponse } from "@/lib/webhook-errors";

export async function GET() {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();

  try {
    const [endpoints, deliveries] = await Promise.all([
      listWebhookEndpoints(db, ctx.team.id),
      listWebhookDeliveries(db, ctx.team.id, 100),
    ]);

    return NextResponse.json({ data: endpoints, deliveries });
  } catch (err) {
    return webhookErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can create webhooks." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const db = getDb();

  try {
    const { endpoint, secret } = await createWebhookEndpoint(
      db,
      ctx.team.id,
      body,
    );
    return NextResponse.json({ ...endpoint, secret }, { status: 201 });
  } catch (err) {
    return webhookErrorResponse(err);
  }
}
