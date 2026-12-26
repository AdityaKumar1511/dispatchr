# dispatchr-sdk

Zero-dependency TypeScript/JavaScript SDK for [Dispatchr](https://github.com/AdityaKumar1511/dispatchr) — a self-hosted, Resend-compatible email API with bring-your-own SMTP.

## Install

```bash
npm install dispatchr-sdk
```

Requires Node.js `>=18` (or any runtime with standard `fetch`).

## Quickstart

```ts
import { Dispatchr, DispatchrError } from "dispatchr-sdk";

const dispatchr = new Dispatchr(process.env.DISPATCHR_API_KEY!, {
  baseUrl: "https://your-dispatchr-api.example.com", // defaults to http://localhost:3001
});

try {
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
  console.log(email);
} catch (err) {
  if (err instanceof DispatchrError) {
    console.error(err.statusCode, err.message, err.body);
  }
  throw err;
}
```

## API

### Emails
- `dispatchr.emails.send(payload, options?)` — Send or schedule an email (`options.idempotencyKey` optional).
- `dispatchr.emails.get(id)` — Fetch email details and delivery events.
- `dispatchr.emails.cancel(id)` — Cancel a queued scheduled email.

### Domains
- `dispatchr.domains.create({ name, region? })` — Register a sending domain (returns `verification_token`).
- `dispatchr.domains.list()` — List registered domains.
- `dispatchr.domains.get(id)` — Get domain details.
- `dispatchr.domains.update(id, { track_opens?, track_clicks? })` — Toggle open/click tracking.
- `dispatchr.domains.verify(id)` — Trigger `_dispatchr.<domain>` DNS TXT verification.
- `dispatchr.domains.delete(id)` — Delete a domain.

## License

[MIT](https://github.com/AdityaKumar1511/dispatchr/blob/main/LICENSE)
