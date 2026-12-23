Self-hostable, Resend-compatible email API. Bring your own SMTP or SES. One docker compose up. Full logs, webhooks, and tracking, free forever.

# Dispatchr

![Dispatchr demo](docs/demo.gif)

> Demo GIF placeholder: record a quick flow (login -> create key -> send test email -> see log in dashboard/Mailpit) and save it as `docs/demo.gif`.

Dispatchr is a self-hosted, Resend-style email platform for teams that want the developer experience of a modern email API without giving up control of infrastructure. It accepts API requests, queues delivery with Postgres + pg-boss, sends through SMTP or AWS SES, and gives you a dashboard for logs, domains, webhooks, suppressions, and API keys.

## Quickstart

### 1. Clone and configure

```bash
git clone https://github.com/AdityaKumar1511/dispatchr.git
cd dispatchr
cp .env.example .env
```

For local development, the defaults are enough to send through Mailpit. Keep:

```env
PROVIDER=smtp
ALLOW_UNVERIFIED_DOMAINS=true
```

### 2. Start everything

```bash
docker compose up --build
```

Services:

- Dashboard: http://localhost:3000
- API: http://localhost:3001
- Mailpit inbox: http://localhost:8025

Run migrations once (first terminal/session):

```bash
pnpm install
pnpm db:migrate
```

### 3. Create an account

Open http://localhost:3000/login, create an account, and sign in.

### 4. Create an API key

In the dashboard, go to **API Keys** and create a key. Copy it now (it is shown once).

### 5. Send an email

```bash
curl -X POST http://localhost:3001/emails \
  -H "Authorization: Bearer re_your_api_key" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: hello-dispatchr-001" \
  -d '{
    "from": "Dispatchr <hello@example.com>",
    "to": ["you@example.com"],
    "subject": "Hello from Dispatchr",
    "html": "<p>It works.</p>",
    "text": "It works."
  }'
```

### 6. See it in Mailpit and the dashboard

- Mailpit: http://localhost:8025 (captured SMTP message)
- Dashboard Emails page: http://localhost:3000/emails (request, status, events, preview)

## Architecture

```mermaid
flowchart LR
    Client["Your app / SDK / curl"] -->|"POST /emails + API key"| API["Dispatchr API (Hono)"]
    Dashboard["Dashboard (Next.js)"] -->|"session auth"| API
    Dashboard -->|"reads/writes"| DB[("Postgres")]

    API -->|"validate + store email"| DB
    API -->|"enqueue send-email"| Boss["pg-boss queue"]
    API -->|"tracking routes /t/*"| DB

    Boss --> Worker["Worker"]
    Worker -->|"render/inject tracking + send"| Provider{"Provider"}
    Provider --> SMTP["SMTP / Mailpit"]
    Provider --> SES["AWS SES"]

    Worker -->|"email_events + status"| DB
    Worker -->|"enqueue deliver-webhook"| Boss
    Boss --> WebhookWorker["Webhook delivery"]
    WebhookWorker -->|"signed POST"| Endpoint["Your webhook endpoint"]
    WebhookWorker -->|"delivery attempts"| DB
```


## Features

- **Resend-compatible send flow**: `POST /emails` accepts familiar fields (`from`, `to`, `subject`, `html`/`text`, `reply_to`, `headers`, `attachments`, `tags`, `scheduled_at`).
- **Fast API, async delivery**: API validates, stores, and enqueues; worker handles actual sending.
- **Queue + retries**: pg-boss backed jobs with retry/backoff behavior for sends and webhook deliveries.
- **SMTP or AWS SES**: bring your own provider with the same `EmailProvider` interface.
- **Domain management + DKIM**: create domains, get DNS records, verify status.
- **Webhooks**: per-endpoint subscriptions, HMAC signatures, timestamp + delivery ID headers, retries, delivery logs, replay.
- **Tracking**: optional per-domain open pixel and click redirect tracking (opens marked approximate).
- **Scheduling + cancel**: schedule sends with `scheduled_at` and cancel queued scheduled emails.
- **Rate limiting**: per-API-key sliding window in Postgres, `429` + `Retry-After`.
- **Idempotency**: safe retries with `Idempotency-Key` (same payload replay, conflicting payload rejected).
- **Suppressions**: suppress recipients (e.g. bounce/complaint/manual) to prevent accidental sends.
- **Dashboard**: dark mission-control UI for emails, domains, API keys, suppressions, webhooks, and settings.
- **SDK + examples**: TypeScript SDK package and local webhook receiver example.

## API reference

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | No | Health check (`{ ok: true }`). |
| `GET` | `/` | No | Service metadata. |
| `POST` | `/emails` | API key | Send or schedule an email. Supports `Idempotency-Key`. |
| `GET` | `/emails` | API key | List emails (supports filters like status/limit/cursor style query params used by API). |
| `GET` | `/emails/:id` | API key | Get email details, content, and events. |
| `POST` | `/emails/:id/cancel` | API key | Cancel a scheduled email that is still queued. |
| `POST` | `/api-keys` | API key (full) | Create API key (secret returned once). |
| `GET` | `/api-keys` | API key (full) | List API keys (no secrets). |
| `DELETE` | `/api-keys/:id` | API key (full) | Revoke/delete API key. |
| `POST` | `/domains` | API key (full) | Add a domain and return DNS records. |
| `GET` | `/domains` | API key (full) | List domains. |
| `GET` | `/domains/:id` | API key (full) | Get domain details + DNS records. |
| `PATCH` | `/domains/:id` | API key (full) | Update domain tracking toggles (`track_opens`, `track_clicks`). |
| `POST` | `/domains/:id/verify` | API key (full) | Trigger domain verification check. |
| `POST` | `/suppressions` | API key (full) | Add suppression. |
| `GET` | `/suppressions` | API key (full) | List suppressions. |
| `DELETE` | `/suppressions/:address` | API key (full) | Remove suppression. |
| `POST` | `/webhooks` | API key (full) | Create webhook endpoint (signing secret returned once). |
| `GET` | `/webhooks` | API key (full) | List webhook endpoints. |
| `GET` | `/webhooks/:id` | API key (full) | Get webhook endpoint. |
| `PATCH` | `/webhooks/:id` | API key (full) | Update webhook endpoint. |
| `DELETE` | `/webhooks/:id` | API key (full) | Delete webhook endpoint. |
| `POST` | `/webhooks/:id/rotate-secret` | API key (full) | Rotate signing secret (returned once). |
| `GET` | `/webhooks/:id/deliveries` | API key (full) | List webhook deliveries. |
| `POST` | `/webhooks/deliveries/:id/resend` | API key (full) | Replay a webhook delivery. |
| `GET` | `/t/o/:id.gif` | Public | Open tracking pixel (records approximate open). |
| `GET` | `/t/c/:id` | Public | Click tracking redirect (validated http/https target only). |

### Auth notes

- Use `Authorization: Bearer <api_key>` for API routes.
- API keys are scoped by team and permission (`full` or `sending`).
- Dashboard routes use session auth (Better Auth) and are separate from the public API.

## Security notes

- **Hashed API keys**: API keys are generated once and stored only as SHA-256 hashes.
- **Signed webhooks**: each delivery includes `X-Dispatchr-Signature` (`sha256=...` HMAC of `${timestamp}.${rawBody}`), `X-Dispatchr-Timestamp`, and `X-Dispatchr-Id`.
- **SSRF protection**: webhook delivery validates URLs, resolves DNS, blocks private/loopback/link-local targets, and rechecks redirect targets (local bypass only with `ALLOW_PRIVATE_WEBHOOKS=true` for development).
- **Sandboxed previews**: dashboard HTML email previews render in an iframe with `sandbox=""` (no scripts/same-origin privileges).
- **Safety defaults**: unverified-domain sending is blocked unless `ALLOW_UNVERIFIED_DOMAINS=true` (useful for local dev).

## How deliverability works

Email deliverability depends on proving your domain is allowed to send mail and that messages are authentic.

- **SPF (Sender Policy Framework)**: a DNS TXT record that lists which mail servers are allowed to send for your domain. Receivers check the sending server against this list.
- **DKIM (DomainKeys Identified Mail)**: cryptographic signatures added to outgoing mail. You publish DKIM public keys in DNS (Dispatchr/your provider gives CNAME/TXT records), and receivers verify the signature.
- **DMARC (Domain-based Message Authentication, Reporting, and Conformance)**: a DNS policy that tells receivers what to do when SPF/DKIM fail (monitor/quarantine/reject) and where to send reports.

Practical setup order:
1. Add your domain in Dispatchr.
2. Publish the DKIM/SPF/DMARC DNS records shown by Dispatchr/provider.
3. Verify the domain.
4. Start with low volume, monitor bounces/complaints, and keep suppression handling enabled.

## Writing a new provider

Providers live in `packages/providers/src` and implement the `EmailProvider` interface:

```ts
export interface EmailProvider {
  readonly name: string;
  send(message: SendEmailMessage): Promise<SendEmailResult>;
  createDomain(domain: string): Promise<DnsRecord[]>;
  getDomainStatus(domain: string): Promise<DomainStatus>;
}
```

To add one:

1. Create a new file (e.g. `packages/providers/src/postmark.ts`) that implements `EmailProvider`.
2. Export it from `packages/providers/src/index.ts`.
3. Extend `createEmailProvider()` in `packages/providers/src/index.ts` to select it via `PROVIDER`.
4. Add env vars/docs in `.env.example` and `README.md`.
5. Add tests (provider unit tests + API/worker integration coverage where relevant).

Keep provider behavior consistent:
- `send()` returns a provider message ID.
- `createDomain()` returns DNS records the dashboard/API can display.
- `getDomainStatus()` maps provider state into `pending | verified | failed`.

## Local development (without Docker)

```bash
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm dev:api      # terminal 1
pnpm dev:worker   # terminal 2
pnpm dev:dashboard # terminal 3
```

## Production note (important)

You are responsible for your own sending; follow anti-spam laws and include unsubscribe links for marketing email.

## License

MIT (see `LICENSE`).
