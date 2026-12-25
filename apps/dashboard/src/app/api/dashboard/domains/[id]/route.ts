import { and, domains, eq } from "@dispatchr/db";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { canManageWorkspace, isValidUuid } from "@/lib/guards";
import { getDashboardContext } from "@/lib/session";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can delete domains." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Domain not found." }, { status: 404 });
  }
  const db = getDb();

  const deleted = await db
    .delete(domains)
    .where(and(eq(domains.id, id), eq(domains.teamId, ctx.team.id)))
    .returning({ id: domains.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Domain not found." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true, id });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ctx = await getDashboardContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(ctx.role)) {
    return NextResponse.json(
      { error: "Only owners and admins can update domains." },
      { status: 403 },
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Domain not found." }, { status: 404 });
  }
  let body: { track_opens?: unknown; track_clicks?: unknown };
  try {
    body = (await request.json()) as { track_opens?: unknown; track_clicks?: unknown };
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const trackOpens = typeof body.track_opens === "boolean" ? body.track_opens : undefined;
  const trackClicks = typeof body.track_clicks === "boolean" ? body.track_clicks : undefined;
  if (trackOpens === undefined && trackClicks === undefined) {
    return NextResponse.json(
      { error: "Provide track_opens and/or track_clicks as booleans." },
      { status: 422 },
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(domains)
    .set({
      ...(trackOpens !== undefined ? { trackOpens } : {}),
      ...(trackClicks !== undefined ? { trackClicks } : {}),
    })
    .where(and(eq(domains.id, id), eq(domains.teamId, ctx.team.id)))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Domain not found." }, { status: 404 });
  }

  return NextResponse.json({
    id: updated.id,
    name: updated.name,
    status: updated.status,
    region: updated.region,
    trackOpens: updated.trackOpens,
    trackClicks: updated.trackClicks,
    verifiedAt: updated.verifiedAt ? updated.verifiedAt.toISOString() : null,
    createdAt: updated.createdAt.toISOString(),
  });
}
