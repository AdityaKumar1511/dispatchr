# Contributing to Dispatchr

Thanks for contributing.

## Prerequisites

- Node.js 22+
- pnpm 10+
- Docker (recommended for Postgres/Mailpit)

## Local setup

```bash
git clone https://github.com/AdityaKumar1511/dispatchr.git
cd dispatchr
cp .env.example .env
pnpm install
docker compose up -d postgres mailpit
pnpm db:migrate
```

Run apps in separate terminals:

```bash
pnpm dev:api
pnpm dev:worker
pnpm dev:dashboard
```

## Common commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm db:generate
pnpm db:migrate
```

## Development notes

- Keep the API Resend-compatible where practical (`POST /emails`).
- Keep send path fast: validate -> persist -> enqueue. Provider calls belong in the worker.
- All providers must implement the `EmailProvider` interface.
- API keys are shown once and stored only as SHA-256 hashes.
- Do not weaken webhook SSRF protections or signed-webhook verification.

## Pull requests

- Keep changes focused and include tests for behavior changes.
- Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` before opening a PR.
- Update `README.md` / `.env.example` when adding config or user-facing behavior.
- If you change the DB schema, include a Drizzle migration.

## Reporting bugs

Use the GitHub bug report template and include reproduction steps, logs, and environment details.
