# dispatchr

Self-hosted, Resend-compatible email API. Bring your own SES or SMTP. Queue, webhooks, domain verification and a live dashboard, free forever.

## Webhooks

Webhook endpoints are managed from the dashboard **Webhooks** page or with a full-permission API key:

```bash
curl -X POST http://localhost:3001/webhooks \
  -H "Authorization: Bearer re_your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/webhooks/dispatchr",
    "events": ["email.sent", "email.failed", "email.bounced"],
    "active": true
  }'
```

The response includes a one-time `whsec_...` signing secret. Save it immediately; it is never returned again.

Every delivery signs the exact JSON bytes as:

```text
HMAC-SHA256(secret, "${timestamp}.${rawBody}")
```

Headers sent with each request:

- `X-Dispatchr-Signature: sha256:<hex>`
- `X-Dispatchr-Timestamp: <unix seconds>`
- `X-Dispatchr-Id: <delivery id>`

Receivers should reject timestamps older than five minutes.

### Local receiver

For local development, allow private webhook URLs and run the bundled verifier:

```bash
cp .env.example .env
# set ALLOW_PRIVATE_WEBHOOKS=true and DISPATCHR_WEBHOOK_SECRET=whsec_...
pnpm tsx examples/webhook-receiver.ts
```

Then use `http://localhost:4000/webhooks/dispatchr` as the endpoint URL in the dashboard. Failed deliveries can be replayed from the delivery log with **Resend**.

`ALLOW_PRIVATE_WEBHOOKS=true` bypasses SSRF address blocking and is intended for local development only. Production defaults to `false`.
