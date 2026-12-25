<div align="center">
  <img src="docs/logo.svg" alt="dispatchr" width="220" />

  <h3>Self-hosted, Resend-compatible email API. Bring your own SMTP.</h3>

  <p>
    Fast HTTP intake, durable Postgres queue, signed webhooks, open/click tracking, and a clean web dashboard — free forever and MIT licensed.
  </p>

  <p>
    <a href="https://github.com/AdityaKumar1511/dispatchr/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/AdityaKumar1511/dispatchr/ci.yml?branch=main&label=CI&style=flat-square" alt="CI status" />
    </a>
    <img src="https://img.shields.io/badge/license-MIT-2752e7?style=flat-square" alt="MIT License" />
    <img src="https://img.shields.io/badge/node-%3E%3D22-0f141c?style=flat-square" alt="Node 22+" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Docker-Compose-2496ed?style=flat-square" alt="Docker Compose" />
  </p>

  <p>
    <a href="#quickstart">Quickstart</a> ·
    <a href="#sending-to-real-inboxes">Real Inboxes</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#api-reference">API Reference</a> ·
    <a href="#production-deployment">Deploy</a>
  </p>
</div>

---

## Why Dispatchr?

Teams love the developer experience of modern transactional email APIs like Resend, without always wanting SaaS lock-in or per-email markups. **Dispatchr** gives you the same clean API workflow on infrastructure you own:

- **Resend-compatible send API** — `POST /emails` with `from`, `to`, `cc`, `bcc`, `subject`, `html`/`text`, `reply_to`, `headers`, `attachments`, `tags`, and `scheduled_at`.
- **Fast API, durable async delivery** — API validates, stores, and enqueues; the worker sends via SMTP with retries and exponential backoff (`pg-boss`).
- **Bring your own SMTP** — Mailpit for local development, or any relay in production (Brevo, Resend SMTP, Mailgun, Postmark, Gmail App Password, etc.).
- **Clean web dashboard** — real-time email logs, sandboxed HTML previews, domains, API keys, webhooks, suppressions, and workspace settings.
- **Built-in production basics** — idempotency keys, sliding-window rate limiting, HMAC-signed webhooks with SSRF protection & replay, suppression lists, scheduled sends + cancel, and optional open/click tracking.
- **TypeScript SDK & examples** — `@dispatchr/sdk` package plus a local webhook receiver example.

---

## Quickstart

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) & Docker Compose
- [Node.js](https://nodejs.org/) `>=22` and [pnpm](https://pnpm.io/) `>=10` (for migrations or running apps outside Docker)

### 1. Clone and configure

```bash
git clone https://github.com/AdityaKumar1511/dispatchr.git
cd dispatchr
cp .env.example .env
```

The defaults in `.env.example` work out of the box with **Mailpit**:
- `SMTP_HOST` is commented out, so `pnpm dev:*` uses `localhost:1025` and Docker Compose uses `mailpit:1025`.
- `ALLOW_UNVERIFIED_DOMAINS=true` allows local sending without DNS verification.

### 2. Start the stack and migrate

```bash
docker compose up --build -d
pnpm install
pnpm db:migrate
```

| Service | URL |
|---|---|
| Dashboard | http://localhost:3000 |
| API | http://localhost:3001 |
| Health check | http://localhost:3001/health |
| Mailpit inbox (local capture) | http://localhost:8025 |

### 3. Sign up, add a domain, and create an API key

1. Open http://localhost:3000/signup and create your account.
2. Go to **Domains** (`/dashboard/domains`) and register your sender domain (e.g. `example.com`). In SMTP mode it is immediately marked `verified`.
3. Go to **API Keys** (`/dashboard/api-keys`), create a key, and copy the `re_...` secret (shown once).

### 4. Send your first email

**curl (macOS / Linux / Git Bash):**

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

**PowerShell (Windows):**

```powershell
$headers = @{
  "Authorization" = "Bearer re_your_api_key"
  "Content-Type"  = "application/json"
}

$body = @{
  from    = "Dispatchr <hello@example.com>"
  to      = @("you@example.com")
  subject = "Hello from Dispatchr"
  html    = "<p>It works.</p>"
  text    = "It works."
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://localhost:3001/emails" -Headers $headers -Body $body
```

### 5. Inspect the result

- **Mailpit:** http://localhost:8025 (captured SMTP message)
- **Dashboard:** http://localhost:3000/dashboard/emails (status, delivery timeline, headers, sandboxed HTML preview)

---

## Sending to real inboxes

Uncomment `SMTP_HOST` in `.env` and fill in your relay credentials, then restart the **worker** (and API).

> **Tip:** Make sure your sender domain (e.g. `gmail.com` or `yourdomain.com`) is also registered under **Domains** in the dashboard.

<details>
<summary><b>Option A — Gmail App Password (quick personal testing)</b></summary>

1. Enable 2-Step Verification and generate an App Password at https://myaccount.google.com/apppasswords.
2. Update `.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=you@gmail.com
   SMTP_PASS=your_16_char_app_password
   SMTP_SECURE=true
   ```
3. Send with `"from": "Your Name <you@gmail.com>"`. *(Best for testing — use a transactional relay below for real apps and primary-inbox deliverability.)*
</details>

<details>
<summary><b>Option B — Brevo SMTP (free tier: 300 emails/day)</b></summary>

```env
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=your_brevo_smtp_login
SMTP_PASS=your_brevo_smtp_key
SMTP_SECURE=false
```
</details>

<details>
<summary><b>Option C — Resend SMTP (free tier: 3,000 emails/month)</b></summary>

```env
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_USER=resend
SMTP_PASS=re_your_resend_api_key
SMTP_SECURE=true
```
</details>

*(Once `SMTP_HOST` is set, Mailpit is no longer needed locally — you can stop it with `docker stop dispatchr-mailpit-1`.)*

---

## TypeScript SDK

```ts
import { Dispatchr } from "@dispatchr/sdk";

const dispatchr = new Dispatchr(process.env.DISPATCHR_API_KEY!, {
  baseUrl: "http://localhost:3001",
});

const { id } = await dispatchr.emails.send(
  {
    from: "Dispatchr <hello@example.com>",
    to: ["you@example.com"],
    subject: "Hello from Dispatchr",
    html: "<p>Delivered via self-hosted queue.</p>",
    text: "Delivered via self-hosted queue.",
  },
  { idempotencyKey: "welcome-001" },
);

const email = await dispatchr.emails.get(id);
```

---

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
    Worker -->|"render/inject tracking + send"| SMTP["SMTP Relay / Mailpit"]

    Worker -->|"email_events + status"| DB
    Worker -->|"enqueue deliver-webhook"| Boss
    Boss --> WebhookWorker["Webhook delivery"]
    WebhookWorker -->|"signed POST"| Endpoint["Your webhook endpoint"]
    WebhookWorker -->|"delivery attempts"| DB
```

### Repository layout

```text
dispatchr/
├── apps/
│   ├── api/          # Hono REST API + tracking endpoints
│   ├── worker/       # pg-boss email sender & webhook delivery worker
│   └── dashboard/    # Next.js 15 web dashboard & marketing landing page
├── packages/
│   ├── db/           # Drizzle ORM schema, client, migrations & seed
│   ├── providers/    # EmailProvider interface & SMTP provider (nodemailer)
│   ├── webhooks/     # HMAC signing & SSRF-safe webhook HTTP delivery
│   └── sdk/          # @dispatchr/sdk TypeScript client
├── examples/
│   └── webhook-receiver.ts
├── docker-compose.yml       # Local development (includes Mailpit)
└── docker-compose.prod.yml  # Production (requires SMTP_HOST & BETTER_AUTH_SECRET)
```

---

## Local development (without Docker for apps)

The API, worker, dashboard, and DB scripts automatically load the root `.env` file via Node 22's built-in `process.loadEnvFile`.

```bash
pnpm install
cp .env.example .env
docker compose up -d postgres mailpit
pnpm db:migrate

# Start in separate terminals:
pnpm dev:api        # http://localhost:3001
pnpm dev:worker     # background queue worker
pnpm dev:dashboard  # http://localhost:3000
```

Useful scripts:

```bash
pnpm build       # Build all workspace packages & apps
pnpm typecheck   # Typecheck all workspace projects
pnpm test        # Run Vitest unit & integration suites
pnpm db:generate # Generate new Drizzle migration
pnpm db:migrate  # Apply pending migrations
pnpm db:seed     # Seed a default team & API key
```

---

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://dispatchr:dispatchr@localhost:5432/dispatchr` | Postgres connection string |
| `PORT` | `3001` | API server port |
| `HOST` | `0.0.0.0` | API bind address |
| `API_BASE_URL` | `http://localhost:3001` | API URL used by dashboard |
| `PROVIDER` | `smtp` | Email transport provider (`smtp`) |
| `SMTP_HOST` | `localhost` *(dev)* / `mailpit` *(Docker)* | SMTP relay hostname |
| `SMTP_PORT` | `1025` | SMTP port (`587` STARTTLS, `465` TLS) |
| `SMTP_SECURE` | `false` | Use implicit TLS (`true` for port `465`) |
| `SMTP_USER` / `SMTP_PASS` | *(empty)* | SMTP authentication credentials |
| `ALLOW_UNVERIFIED_DOMAINS` | `true` *(dev)* / `false` *(prod)* | Allow sending from unverified registered domains |
| `WORKER_CONCURRENCY` | `10` | Parallel worker job handlers per queue |
| `ALLOW_PRIVATE_WEBHOOKS` | `true` *(dev)* / `false` *(prod)* | Allow localhost/private webhook targets in dev |
| `BETTER_AUTH_SECRET` | *(dev fallback)* | Required in production; random 32+ char secret |
| `BETTER_AUTH_URL` | `http://localhost:3000` | Public dashboard URL for Better Auth |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | Public dashboard base URL |
| `TRACKING_BASE_URL` | `http://localhost:3001` | Public API URL for open pixels & click redirects |
| `RATE_LIMIT_ENABLED` | `true` | Enable sliding-window API rate limiting |
| `RATE_LIMIT_PER_API_KEY` | `100` | Max requests per window per API key |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | Rate-limit window length in seconds |

---

## API reference

Authenticate API requests with `Authorization: Bearer re_your_api_key`. Keys are scoped by team and permission (`full` or `sending`). Dashboard routes use separate session auth (Better Auth).

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Health check (`{ ok: true }`) |
| `GET` | `/` | Public | Service metadata |
| `POST` | `/emails` | API key | Send or schedule an email (supports `Idempotency-Key`) |
| `GET` | `/emails` | API key | List emails with filtering & pagination |
| `GET` | `/emails/:id` | API key | Get email details, content, and events |
| `POST` | `/emails/:id/cancel` | API key | Cancel a queued scheduled email |
| `POST` | `/api-keys` | API key (`full`) | Create API key (plaintext returned once) |
| `GET` | `/api-keys` | API key (`full`) | List API keys (no secrets) |
| `DELETE` | `/api-keys/:id` | API key (`full`) | Revoke/delete API key |
| `POST` | `/domains` | API key (`full`) | Register a sending domain & return DNS records |
| `GET` | `/domains` | API key (`full`) | List domains |
| `GET` | `/domains/:id` | API key (`full`) | Get domain details & DNS records |
| `PATCH` | `/domains/:id` | API key (`full`) | Update tracking toggles (`track_opens`, `track_clicks`) |
| `DELETE` | `/domains/:id` | API key (`full`) | Delete domain |
| `POST` | `/suppressions` | API key (`full`) | Add suppressed address |
| `GET` | `/suppressions` | API key (`full`) | List suppressions |
| `DELETE` | `/suppressions/:address` | API key (`full`) | Remove suppression |
| `POST` | `/webhooks` | API key (`full`) | Create webhook endpoint (signing secret returned once) |
| `GET` | `/webhooks` | API key (`full`) | List webhook endpoints |
| `GET` | `/webhooks/:id` | API key (`full`) | Get webhook endpoint |
| `PATCH` | `/webhooks/:id` | API key (`full`) | Update webhook endpoint |
| `DELETE` | `/webhooks/:id` | API key (`full`) | Delete webhook endpoint |
| `POST` | `/webhooks/:id/rotate-secret` | API key (`full`) | Rotate signing secret (returned once) |
| `GET` | `/webhooks/:id/deliveries` | API key (`full`) | List webhook deliveries |
| `POST` | `/webhooks/deliveries/:id/resend` | API key (`full`) | Replay a webhook delivery |
| `GET` | `/t/o/:id.gif` | Public | Open tracking pixel (approximate) |
| `GET` | `/t/c/:id` | Public | Click tracking redirect (`http`/`https` only) |

---

## Security & deliverability

### Security
- **Hashed API keys:** generated once and stored only as SHA-256 hashes.
- **Signed webhooks:** every delivery includes `X-Dispatchr-Signature` (`sha256=...` HMAC of `${timestamp}.${rawBody}`), `X-Dispatchr-Timestamp`, and `X-Dispatchr-Id`.
- **SSRF protection:** webhook delivery validates URLs, resolves DNS, pins resolved IPs, blocks private/loopback/link-local ranges, and re-validates redirects (`ALLOW_PRIVATE_WEBHOOKS=true` bypasses only in local dev).
- **Sandboxed previews:** HTML previews render inside an `<iframe sandbox="">` with scripts and same-origin access disabled.
- **Domain guardrails:** unregistered domains are always rejected (`403`), and unverified domains are blocked unless `ALLOW_UNVERIFIED_DOMAINS=true`.

### Deliverability checklist
1. Verify your custom domain with your SMTP relay (Brevo, Resend, Mailgun, Postmark, etc.).
2. Publish the **SPF**, **DKIM**, and **DMARC** DNS records provided by your relay.
3. Include both `html` and plain-text `text` bodies and a clear display name in `from`.
4. Start with low volume, monitor bounces/complaints, and keep suppressions enabled.

---

## Production deployment

Use `docker-compose.prod.yml` (omits Mailpit and enforces required secrets):

```bash
# Required in .env for production:
#   SMTP_HOST=smtp.your-relay.com
#   SMTP_PORT=587
#   SMTP_USER=...
#   SMTP_PASS=...
#   BETTER_AUTH_SECRET=<random-32+-char-string>
#   BETTER_AUTH_URL=https://mail.yourdomain.com
#   NEXT_PUBLIC_APP_URL=https://mail.yourdomain.com
#   TRACKING_BASE_URL=https://api.yourdomain.com
#   ALLOW_UNVERIFIED_DOMAINS=false
#   ALLOW_PRIVATE_WEBHOOKS=false

docker compose -f docker-compose.prod.yml up --build -d
```

Place Caddy, Nginx, or Cloudflare in front of ports `3000` (dashboard) and `3001` (API) for HTTPS.

---

## Extending Dispatchr with a new provider

Providers live in `packages/providers/src` and implement `EmailProvider`:

```ts
export interface EmailProvider {
  readonly name: string;
  send(msg: SendEmailInput): Promise<{ providerId: string }>;
  createDomain(name: string): Promise<DnsRecord[]>;
  getDomainStatus(name: string): Promise<DomainStatus>;
}
```

Add your provider file, export it from `packages/providers/src/index.ts`, wire it into `createEmailProvider()` in `packages/providers/src/factory.ts`, document its env vars in `.env.example`, and add tests.

---

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup and conventions.

## Production note

You are responsible for your own sending; follow anti-spam laws and include unsubscribe links for marketing email.

## License

[MIT](LICENSE)
