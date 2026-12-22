"use client";

import { CopyButton } from "@/components/copy-button";

const steps = [
  {
    title: "Clone and configure",
    description: "Grab the repo and copy the example environment file.",
    command: `git clone https://github.com/AdityaKumar1511/dispatchr.git
cd dispatchr
cp .env.example .env`,
  },
  {
    title: "Start the stack",
    description: "Bring up the API, worker, dashboard, Postgres, and Mailpit.",
    command: `docker compose up --build`,
    note: "Then run migrations once: pnpm install && pnpm db:migrate",
  },
  {
    title: "Send your first email",
    description: "Create an API key in the dashboard, then send a request.",
    command: `curl -X POST http://localhost:3001/emails \\
  -H "Authorization: Bearer re_your_api_key" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: hello-dispatchr-001" \\
  -d '{
    "from": "Dispatchr <hello@example.com>",
    "to": ["you@example.com"],
    "subject": "Hello from Dispatchr",
    "html": "<p>It works.</p>"
  }'`,
  },
];

export function Quickstart() {
  return (
    <section id="quickstart" className="section-pad scroll-mt-24">
      <div className="container-page">
        <div className="reveal max-w-[700px]" data-reveal>
          <p className="section-kicker">Self-host quickstart</p>
          <h2 className="section-heading">Up and sending in minutes.</h2>
          <p className="section-sub">
            Run it locally with Docker, then point your app at the API.
          </p>
        </div>

        <div className="mt-14 grid gap-6">
          {steps.map((step, i) => (
            <div
              key={step.title}
              className="reveal surface-card overflow-hidden"
              data-reveal
              style={{ transitionDelay: `${i * 70}ms` }}
            >
              <div className="grid gap-0 lg:grid-cols-[280px_minmax(0,1fr)]">
                <div className="border-b border-[var(--border)] p-6 lg:border-b-0 lg:border-r lg:p-7">
                  <div className="mb-4 flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(124,58,237,0.35)] bg-[rgba(124,58,237,0.10)] font-mono text-[13px] text-[#c4b5fd]">
                    {i + 1}
                  </div>
                  <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-[var(--text)]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-7 text-[var(--text-muted)]">
                    {step.description}
                  </p>
                  {step.note ? (
                    <p className="mt-4 font-mono text-[12px] leading-6 text-[#8f8f99]">
                      {step.note}
                    </p>
                  ) : null}
                </div>
                <div className="relative min-w-0 bg-[rgba(0,0,0,0.2)]">
                  <div className="absolute right-4 top-4 z-10">
                    <CopyButton
                      value={step.command}
                      label={`Copy step ${i + 1}`}
                      className="inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[rgba(12,12,16,0.9)] px-3 text-[12px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text)]"
                    />
                  </div>
                  <pre className="overflow-x-auto p-6 pt-14 font-mono text-[12px] leading-7 text-[#d4d4d8] sm:text-[13px] lg:p-7 lg:pt-7 lg:pr-28">
                    <code>{step.command}</code>
                  </pre>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
