import { WebhookServiceError } from "@dispatchr/webhooks";
import { NextResponse } from "next/server";

export function webhookErrorResponse(err: unknown) {
  if (err instanceof WebhookServiceError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.statusCode },
    );
  }

  console.error("[dashboard] Webhook request failed:", err);
  return NextResponse.json(
    { error: "An unexpected internal error occurred." },
    { status: 500 },
  );
}
