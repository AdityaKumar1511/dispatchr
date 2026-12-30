<div align="center">
  <img src="docs/logo.svg" alt="dispatchr" width="220" />

  <h3>Self-hosted, Resend-compatible email API. Multi-tenant BYO-SMTP.</h3>

  <p>
    Fast HTTP intake, durable Postgres queue, encrypted per-workspace SMTP relays, DNS TXT domain verification, GitHub & Google OAuth, signed webhooks, and a clean web dashboard — free forever and MIT licensed.
  </p>

  <p>
    <a href="https://dispatchr-mauve.vercel.app/">
      <img src="https://img.shields.io/badge/Live%20Demo-dispatchr--mauve.vercel.app-0f141c?style=flat-square&logo=vercel&logoColor=white" alt="Live Demo" />
    </a>
    <a href="https://github.com/AdityaKumar1511/dispatchr/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/AdityaKumar1511/dispatchr/ci.yml?branch=main&label=CI&style=flat-square" alt="CI status" />
    </a>
    <img src="https://img.shields.io/badge/license-MIT-2752e7?style=flat-square" alt="MIT License" />
    <img src="https://img.shields.io/badge/node-%3E%3D22-0f141c?style=flat-square" alt="Node 22+" />
    <img src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Docker-Compose-2496ed?style=flat-square" alt="Docker Compose" />
  </p>

  <p>
    <a href="https://dispatchr-mauve.vercel.app/">Live Demo</a> ·
    <a href="#quickstart">Quickstart</a> ·
    <a href="#multi-user-saas-features">SaaS Features</a> ·
    <a href="#sending-to-real-inboxes">BYO-SMTP</a> ·
    <a href="#oauth-setup">OAuth</a> ·
    <a href="#api-reference">API Reference</a> ·
    <a href="#production-deployment">Deploy</a>
  </p>

  <br />

  <img src="docs/screenshot.jpg" alt="Dispatchr landing page preview" width="100%" />
</div>

---

## Why Dispatchr?

Teams love the developer experience of modern transactional email APIs like Resend, without always wanting SaaS lock-in or per-email markups. **Dispatchr** gives you the same clean API workflow on infrastructure you own — ready for both self-hosting and multi-user SaaS (Model A: BYO-SMTP):

- **Resend-compatible send API** — `POST /emails` with `from`, `to`, `cc`, `bcc`, `subject`, `html`/`text`, `reply_to`, `headers`, `attachments`, `tags`, and `scheduled_at`.
- **Per-workspace BYO-SMTP** — every team connects its own SMTP relay in **Settings**, encrypted at rest with **AES-256-GCM** and verified with a live **Test connection** check. Global fallback is **off** by default (`ALLOW_GLOBAL_SMTP_FALLBACK=false`).
- **Real DNS TXT domain ownership verification** — domains start as `pending` in strict mode and verify via `_dispatchr.<domain>` TXT lookup (`POST /domains/:id/verify`).
- **GitHub & Google OAuth + email auth** — one-click OAuth sign-in (with optional OAuth-only mode so you need zero personal SMTP for auth), plus branded email verification and password reset flows.
- **Team workspaces & roles** — `team_members` table with `owner`, `admin`, and `member` roles managed right from **Settings**.
- **Fast API, durable async delivery** — API validates, stores, and enqueues; the worker sends via SMTP with retries and exponential backoff (`pg-boss`).
- **Built-in production basics** — idempotency keys, per-API-key **and** per-team sliding-window rate limiting, HMAC-signed webhooks with SSRF protection & replay, suppression lists, scheduled sends + cancel, and optional open/click tracking.
- **TypeScript SDK & examples** — `dispatchr-sdk` package (in-repo; npm publish coming soon) plus a local webhook receiver example.

---

## Multi-user SaaS features

| Feature | How it works |
|---|---|
| **BYO-SMTP per workspace** | Saved in `team_smtp_configs`; passwords encrypted with AES-256-GCM using `ENCRYPTION_KEY` (`v1:<iv>:<tag>:<ciphertext>`). Never exposed via API. |
| **Fail-closed global fallback** | `ALLOW_GLOBAL_SMTP_FALLBACK=false` by default — workspaces without their own SMTP relay cannot send through your server `.env` credentials. |
| **DNS ownership verification** | `POST /domains/:id/verify` resolves `_dispatchr.<domain>` TXT records via `node:dns/promises` and checks for `dispatchr-verify=<token>`. |
| **GitHub & Google OAuth** | Enabled automatically when `GITHUB_CLIENT_ID`/`SECRET` or `GOOGLE_CLIENT_ID`/`SECRET` are set. Set `ENABLE_EMAIL_PASSWORD_AUTH=false` for OAuth-only mode. |
| **Email verification & reset** | When `ENABLE_EMAIL_PASSWORD_AUTH=true` and `REQUIRE_EMAIL_VERIFICATION=true`, signups receive branded verification & password-reset links via `SYSTEM_FROM_EMAIL`. |
| **Team members & roles** | `owner`, `admin`, and `member` access backed by `team_members` with Settings UI management. |
| **Per-team rate limiting** | Enforces sliding-window limits both per API key (`RATE_LIMIT_PER_API_KEY`) and per team (`RATE_LIMIT_PER_TEAM`) to prevent multi-key bypass. |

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

Generate an encryption key for workspace SMTP credentials:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste it into `ENCRYPTION_KEY` in `.env`. (For quick local dev with Mailpit and no OAuth app, you can leave `ENABLE_EMAIL_PASSWORD_AUTH=true` and `ALLOW_GLOBAL_SMTP_FALLBACK=true`.)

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

### 3. Sign in, connect SMTP, add a domain, and create an API key

1. Open http://localhost:3000/login and sign in (via GitHub/Google OAuth or email/password).
2. Go to **Settings** (`/dashboard/settings`) → **Workspace SMTP relay (BYO-SMTP)**, save your SMTP relay (e.g. `localhost:1025` for Mailpit, or Brevo/Resend/Gmail for real delivery), and click **Test connection**.
3. Go to **Domains** (`/dashboard/domains`) and register your sender domain (e.g. `example.com`). In strict mode (`ALLOW_UNVERIFIED_DOMAINS=false`), publish the `_dispatchr.<domain>` TXT record shown and click **Verify DNS**.
4. Go to **API Keys** (`/dashboard/api-keys`), create a key, and copy the `re_...` secret (shown once).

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

---

## OAuth setup

Using **GitHub / Google OAuth** avoids needing any personal SMTP account for authentication and blocks unverified/dummy signups automatically.

### GitHub OAuth
1. Go to https://github.com/settings/developers → **OAuth Apps → New OAuth App**.
2. Set:
   - **Homepage URL:** `http://localhost:3000`
   - **Redirect URI:** `http://localhost:3000/api/auth/callback/github`
3. Leave wildcard matching and Device Flow unchecked.
4. Copy the Client ID and generate a Client Secret, then add them to `.env`:
   ```env
   ENABLE_EMAIL_PASSWORD_AUTH=false
   GITHUB_CLIENT_ID=your_client_id
   GITHUB_CLIENT_SECRET=your_client_secret
   ```

### Google OAuth (optional)
1. Go to https://console.cloud.google.com/apis/credentials → **Create OAuth client ID → Web application**.
2. Add Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`.
3. Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to `.env`.

*(For production, also add your live HTTPS domain's `/api/auth/callback/github` and `/api/auth/callback/google` URLs.)*

---

## Sending to real inboxes

Each workspace configures its own relay in **Dashboard → Settings → Workspace SMTP relay (BYO-SMTP)**:

<details>
<summary><b>Option A — Brevo SMTP (recommended free tier: 300 emails/day)</b></summary>

- **Host:** `smtp-relay.brevo.com`
- **Port:** `587` (`Implicit TLS` unchecked)
- **Username / Password:** your Brevo SMTP login & SMTP key
</details>

<details>
<summary><b>Option B — Resend SMTP (free tier: 3,000 emails/month)</b></summary>

- **Host:** `smtp.resend.com`
- **Port:** `465` (`Implicit TLS` checked)
- **Username:** `resend`
- **Password:** your Resend API key (`re_...`)
</details>

<details>
<summary><b>Option C — Gmail App Password (quick personal testing)</b></summary>

- Enable 2-Step Verification and generate an App Password at https://myaccount.google.com/apppasswords.
- **Host:** `smtp.gmail.com`
- **Port:** `465` (`Implicit TLS` checked)
- **Username:** `you@gmail.com`
- **Password:** your 16-char App Password
- Send with `"from": "Your Name <you@gmail.com>"`. *(Best for testing — use Brevo/Resend with a verified custom domain for Primary inbox delivery.)*
</details>

---

## TypeScript SDK

> **Note:** `dispatchr-sdk` is currently available in-repo at [`packages/sdk`](packages/sdk) while npm publishing is pending.

```bash
npm install dispatchr-sdk
```

```ts
import { Dispatchr } from "dispatchr-sdk";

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
    Dashboard["Dashboard (Next.js)"] -->|"OAuth / session auth"| DB[("Postgres")]
    Dashboard -->|"BYO-SMTP + DNS verify"| DB

    API -->|"validate + store + rate limit"| DB
    API -->|"enqueue send-email"| Boss["pg-boss queue"]
    API -->|"tracking routes /t/*"| DB

    Boss --> Worker["Worker"]
    Worker -->|"decrypt team SMTP + send"| SMTP["Workspace BYO-SMTP"]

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
│   ├── api/          # Hono REST API, DNS verification, rate limits & tracking
│   ├── worker/       # pg-boss email sender (BYO-SMTP) & webhook delivery worker
│   └── dashboard/    # Next.js 15 dashboard, OAuth/auth, landing page & vercel.json
├── packages/
│   ├── db/           # Drizzle schema, AES-256-GCM crypto, migrations & seed
│   ├── providers/    # EmailProvider interface & SMTP provider (nodemailer)
│   ├── webhooks/     # HMAC signing & SSRF-safe webhook HTTP delivery
│   └── sdk/          # dispatchr-sdk TypeScript client
├── docs/             # Logo & README preview assets
├── examples/
│   └── webhook-receiver.ts
├── scripts/
│   └── start-combined.mjs   # Runs DB migrations, then API + worker together
├── Dockerfile.render        # Combined free-tier API + worker image for Render
├── render.yaml              # Render Blueprint (free web service)
├── docker-compose.yml       # Local development (includes Mailpit)
└── docker-compose.prod.yml  # Production VPS (enforces secrets, omits Mailpit)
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
| `ENCRYPTION_KEY` | *(required in prod)* | 64-char hex key for AES-256-GCM encryption of workspace SMTP passwords |
| `ALLOW_PRIVATE_SMTP` | `false` | Set `true` only for single-team local dev to allow localhost/private BYO-SMTP hosts (e.g. Mailpit) |
| `ALLOW_GLOBAL_SMTP_FALLBACK` | `false` | Set `true` only for single-team local dev to fall back to `.env` `SMTP_*` |
| `PORT` | `3001` | API server port |
| `HOST` | `0.0.0.0` | API bind address |
| `API_BASE_URL` | `http://localhost:3001` | API URL used by dashboard |
| `PROVIDER` | `smtp` | Email transport provider (`smtp`) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | `localhost` / `1025` / `false` | Optional server-level SMTP (used only for auth emails or fallback if enabled) |
| `SMTP_USER` / `SMTP_PASS` | *(empty)* | Optional server-level SMTP auth credentials |
| `ALLOW_UNVERIFIED_DOMAINS` | `true` *(dev)* / `false` *(prod)* | Allow sending from unverified registered domains |
| `WORKER_CONCURRENCY` | `10` | Parallel worker job handlers per queue |
| `ALLOW_PRIVATE_WEBHOOKS` | `true` *(dev)* / `false` *(prod)* | Allow localhost/private webhook targets in dev |
| `BETTER_AUTH_SECRET` | *(required in prod)* | Random 32+ char session secret |
| `BETTER_AUTH_URL` | `http://localhost:3000` | Public dashboard URL for Better Auth |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | Public dashboard base URL |
| `ENABLE_EMAIL_PASSWORD_AUTH` | `true` | Set `false` for OAuth-only sign-in |
| `DISABLE_SIGNUP` | `false` | Disable new email/password registrations |
| `REQUIRE_EMAIL_VERIFICATION` | `false` *(dev)* / `true` *(prod)* | Require verifying email before dashboard access |
| `SYSTEM_FROM_EMAIL` | *(empty)* | Sender header for verification & password-reset emails |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | *(empty)* | Enables **Continue with GitHub** automatically |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | *(empty)* | Enables **Continue with Google** automatically |
| `TRACKING_BASE_URL` | `http://localhost:3001` | Public API URL for open pixels & click redirects |
| `RATE_LIMIT_ENABLED` | `true` | Enable sliding-window API rate limiting |
| `RATE_LIMIT_PER_API_KEY` | `100` | Max requests per window per API key |
| `RATE_LIMIT_PER_TEAM` | `300` | Max requests per window per workspace (prevents multi-key bypass) |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | Rate-limit window length in seconds |

---

## API reference

Authenticate API requests with `Authorization: Bearer re_your_api_key`. Keys are scoped by team and permission (`full` or `sending`). Dashboard routes use separate session auth (Better Auth).

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Health check (`{ "status": "ok", "service": "api" }`) |
| `GET` | `/` | Public | Service metadata |
| `POST` | `/emails` | API key | Send or schedule an email (supports `Idempotency-Key`) |
| `GET` | `/emails` | API key | List emails with filtering & pagination |
| `GET` | `/emails/:id` | API key | Get email details, content, and events |
| `POST` | `/emails/:id/cancel` | API key | Cancel a queued scheduled email |
| `POST` | `/api-keys` | API key (`full`) | Create API key (plaintext returned once) |
| `GET` | `/api-keys` | API key (`full`) | List API keys (no secrets) |
| `DELETE` | `/api-keys/:id` | API key (`full`) | Revoke/delete API key |
| `POST` | `/domains` | API key (`full`) | Register a sending domain & return DNS records + `verification_token` |
| `GET` | `/domains` | API key (`full`) | List domains |
| `GET` | `/domains/:id` | API key (`full`) | Get domain details & DNS records |
| `PATCH` | `/domains/:id` | API key (`full`) | Update tracking toggles (`track_opens`, `track_clicks`) |
| `POST` | `/domains/:id/verify` | API key (`full`) | Verify domain ownership via `_dispatchr.<domain>` DNS TXT record |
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

### Idempotency & SMTP delivery semantics

- **`Idempotency-Key` retention:** Keys are scoped per team and retained for `max(now + 24h, scheduled_at + 24h)`. Immediate sends expire 24 hours after intake; future scheduled sends stay protected until 24 hours after their scheduled time. Reusing a key with the same payload replays the original response; reusing it with a different payload returns `409 Conflict`. After expiry, the stale row is replaced and a new email is queued.
- **Ambiguous post-`DATA` SMTP drops:** Each email is stamped with a pinned RFC 5322 `Message-ID` (`<email-uuid@domain>`) persisted before sending. If an SMTP connection drops or times out *after* `DATA` transmission starts (without an explicit `4xx`/`5xx` rejection), Dispatchr **pauses auto-retries**, sets the email status to **`uncertain`**, records the error & `Message-ID`, and emits an **`email.uncertain`** webhook so the workspace owner can check their relay logs before resending.

---

## Security & deliverability

### Security
- **Encrypted workspace SMTP credentials:** AES-256-GCM at rest (`packages/db/src/crypto.ts`).
- **Fail-closed sending:** `ALLOW_GLOBAL_SMTP_FALLBACK=false` by default so tenants never send through server `.env` credentials.
- **Hashed API keys:** generated once and stored only as SHA-256 hashes.
- **Signed webhooks:** every delivery includes `X-Dispatchr-Signature` (`sha256=...` HMAC of `${timestamp}.${rawBody}`), `X-Dispatchr-Timestamp`, and `X-Dispatchr-Id`.
- **SSRF protection:** both webhook delivery and BYO-SMTP connections validate hosts, resolve DNS, block private/loopback/link-local IP ranges, and pin resolved IPs for webhooks (`ALLOW_PRIVATE_WEBHOOKS=true` / `ALLOW_PRIVATE_SMTP=true` bypass only for local dev).
- **Role & input hardening:** workspace mutations enforce `owner`/`admin` roles, route params validate UUIDs, and the dashboard sets standard security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- **Sandboxed previews & escaped templates:** dashboard HTML previews render in an `<iframe sandbox="">`, and auth/test email templates escape dynamic values.
- **Per-team rate limiting:** prevents users from bypassing quotas by creating multiple API keys.

### Deliverability checklist
1. Verify your custom domain with your SMTP relay (Brevo, Resend, Mailgun, Postmark, etc.).
2. Publish the **SPF**, **DKIM**, and **DMARC** DNS records provided by your relay.
3. Include both `html` and plain-text `text` bodies and a clear display name in `from`.
4. Start with low volume, monitor bounces/complaints, and keep suppressions enabled.

---

## Production deployment

### Option 1 — Free cloud tier (Neon + Render + Vercel)

Dispatchr ships ready-to-deploy configs for a **$0/month** stack:

1. **Database ([Neon](https://neon.tech)):** Create a Postgres project and copy the **direct** (non-`-pooler`) connection string with `?sslmode=verify-full`.
2. **API + Worker ([Render](https://render.com)):** Deploy from the included [render.yaml](render.yaml) Blueprint. It builds [Dockerfile.render](Dockerfile.render) (running `packages/db` migrations automatically via [scripts/start-combined.mjs](scripts/start-combined.mjs) before starting both the API and worker). Set:
   - `DATABASE_URL` — your Neon connection string
   - `ENCRYPTION_KEY` — 64-char hex key
   - `TRACKING_BASE_URL` — your assigned `https://<service>.onrender.com` URL
3. **Dashboard ([Vercel](https://vercel.com)):** Import this repo with **Root Directory** set to `apps/dashboard` and **Framework Preset** set to `Next.js` (uses [apps/dashboard/vercel.json](apps/dashboard/vercel.json)). Set:
   - `DATABASE_URL` — same Neon Postgres URL
   - `ENCRYPTION_KEY` — **exact same** 64-char hex key as Render
   - `BETTER_AUTH_SECRET` — random 32+ char string
   - `BETTER_AUTH_URL` — your `https://<project>.vercel.app` URL (no trailing slash)
   - `NEXT_PUBLIC_APP_URL` — same Vercel URL (**save as Type: `Config`**, not `Secret`, on Vercel)
   - `API_BASE_URL` — your `https://<service>.onrender.com` URL (no trailing slash)
   - `ALLOW_GLOBAL_SMTP_FALLBACK=false`, `ALLOW_PRIVATE_SMTP=false`, `ALLOW_UNVERIFIED_DOMAINS=false`, `ENABLE_EMAIL_PASSWORD_AUTH=false`
   - `GITHUB_CLIENT_ID` & `GITHUB_CLIENT_SECRET` (and/or Google OAuth vars)
4. **OAuth callback:** Add `https://<project>.vercel.app/api/auth/callback/github` (or `/google`) to your OAuth App's Redirect URIs.

> **Note:** On Render's free plan:
> - Outbound SMTP ports **25, 465, and 587** are **blocked** by Render (ports 465 and 587 open on paid Render plans; port 25 is always blocked). For real SMTP sending on standard ports, run **Option 2 (Docker Compose on a VPS)** or upgrade Render to a paid plan — or configure a BYO-SMTP relay that accepts an alternate unblocked port (e.g. `2525`, if your relay supports it).
> - Free web services sleep when idle; the first request after inactivity takes ~30–50 seconds to wake up, and scheduled sends/retries do not run while asleep.

### Option 2 — Self-hosted VPS (Docker Compose)

Use `docker-compose.prod.yml` (omits Mailpit and enforces required secrets):

```bash
# Required in .env for production:
#   ENCRYPTION_KEY=<64-char-hex-key>
#   BETTER_AUTH_SECRET=<random-32+-char-string>
#   ALLOW_GLOBAL_SMTP_FALLBACK=false
#   ALLOW_PRIVATE_SMTP=false
#   ALLOW_UNVERIFIED_DOMAINS=false
#   ALLOW_PRIVATE_WEBHOOKS=false
#   ENABLE_EMAIL_PASSWORD_AUTH=false     # recommended with GitHub/Google OAuth
#   GITHUB_CLIENT_ID=...
#   GITHUB_CLIENT_SECRET=...
#   BETTER_AUTH_URL=https://mail.yourdomain.com
#   NEXT_PUBLIC_APP_URL=https://mail.yourdomain.com
#   TRACKING_BASE_URL=https://api.yourdomain.com
#   # Optional (only needed if email/password auth or global fallback is enabled):
#   # SMTP_HOST=smtp.your-relay.com

docker compose -f docker-compose.prod.yml up --build -d
```

Place Caddy, Nginx, or Cloudflare in front of ports `3000` (dashboard) and `3001` (API) for HTTPS.

---

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup and conventions.

## Production note

You are responsible for your own sending; follow anti-spam laws and include unsubscribe links for marketing email.

## License

[MIT](LICENSE)
