import {
  and,
  type Database,
  eq,
  inArray,
  webhookDeliveries,
  webhookEndpoints,
} from "@dispatchr/db";
import {
  buildWebhookHeaders,
  postWebhook,
  recordDeliveryFailure,
  recordDeliverySuccess,
  stringifyWebhookPayload,
  WEBHOOK_DELIVERY_QUEUE,
  type WebhookJobData,
} from "@dispatchr/webhooks";
import type PgBoss from "pg-boss";

export { WEBHOOK_DELIVERY_QUEUE };

export async function handleDeliverWebhookJob(
  db: Database,
  boss: PgBoss,
  job: PgBoss.Job<WebhookJobData>,
): Promise<void> {
  const { deliveryId } = job.data;
  const attempt = job.data.attempt ?? 1;

  const [row] = await db
    .select({
      delivery: webhookDeliveries,
      endpoint: webhookEndpoints,
    })
    .from(webhookDeliveries)
    .innerJoin(
      webhookEndpoints,
      eq(webhookDeliveries.endpointId, webhookEndpoints.id),
    )
    .where(eq(webhookDeliveries.id, deliveryId))
    .limit(1);

  if (!row) {
    console.warn(
      `[worker] Webhook delivery ${deliveryId} not found; skipping job ${job.id}.`,
    );
    return;
  }

  if (row.delivery.status === "delivered" || row.delivery.status === "failed") {
    console.log(
      `[worker] Webhook delivery ${deliveryId} already "${row.delivery.status}"; skipping job ${job.id}.`,
    );
    return;
  }

  if (!row.endpoint.active) {
    await db
      .update(webhookDeliveries)
      .set({
        status: "failed",
        lastError: "Webhook endpoint is disabled.",
        nextRetryAt: null,
      })
      .where(eq(webhookDeliveries.id, deliveryId));
    console.log(
      `[worker] Webhook endpoint ${row.endpoint.id} is disabled; canceling delivery ${deliveryId}.`,
    );
    return;
  }

  const claimed = await db
    .update(webhookDeliveries)
    .set({ status: "delivering" })
    .where(
      and(
        eq(webhookDeliveries.id, deliveryId),
        inArray(webhookDeliveries.status, ["pending", "retrying"]),
      ),
    )
    .returning({ id: webhookDeliveries.id });

  if (claimed.length === 0) {
    console.log(
      `[worker] Webhook delivery ${deliveryId} already claimed by another worker; skipping job ${job.id}.`,
    );
    return;
  }

  const rawBody = stringifyWebhookPayload(row.delivery.payload);
  const timestamp = Math.floor(Date.now() / 1000);
  const headers = buildWebhookHeaders({
    deliveryId,
    secret: row.endpoint.secret,
    timestamp,
    rawBody,
  });

  try {
    const response = await postWebhook(row.endpoint.url, rawBody, headers);
    const succeeded =
      response.statusCode >= 200 && response.statusCode < 300;

    if (succeeded) {
      await recordDeliverySuccess(
        db,
        deliveryId,
        attempt,
        response.statusCode,
        response.body,
      );
      console.log(
        `[worker] Delivered webhook ${deliveryId} to ${row.endpoint.url} (HTTP ${response.statusCode}).`,
      );
      return;
    }

    const message = `Webhook endpoint returned HTTP ${response.statusCode}`;
    const status = await recordDeliveryFailure(
      db,
      boss,
      deliveryId,
      attempt,
      response.statusCode,
      response.body,
      message,
    );

    console.warn(
      `[worker] Webhook delivery ${deliveryId} failed (attempt ${attempt}): ${message}; status=${status}.`,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = await recordDeliveryFailure(
      db,
      boss,
      deliveryId,
      attempt,
      null,
      message,
      message,
    );

    console.warn(
      `[worker] Webhook delivery ${deliveryId} errored (attempt ${attempt}): ${message}; status=${status}.`,
    );
  }
}
