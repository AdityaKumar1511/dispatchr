"use client";

import { Database, Globe, Inbox, Layers, Server, Webhook } from "lucide-react";

const steps = [
  {
    title: "Your app calls the API",
    body: "Send a simple HTTP request, just like you would with Resend. The endpoint accepts familiar fields like from, to, subject, and html.",
  },
  {
    title: "The API validates and stores it",
    body: "Dispatchr checks the request, applies idempotency and rate limits, stores the email, and responds right away.",
  },
  {
    title: "A queue holds the job safely",
    body: "The message is placed on a Postgres-backed queue (pg-boss) so delivery can retry reliably without blocking your app.",
  },
  {
    title: "The worker delivers it",
    body: "A worker picks up the job and sends through your provider — your own SMTP server or AWS SES — using the same provider interface.",
  },
  {
    title: "Events and webhooks are recorded",
    body: "Delivery events are logged, signed webhooks notify your app, and you can inspect everything in the dashboard.",
  },
];

function Node({
  icon: Icon,
  label,
  sub,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  sub?: string;
}) {
  return (
    <div className="relative z-10 flex min-w-[132px] flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[rgba(12,12,16,0.92)] px-5 py-4 shadow-[0_8px_30px_rgba(0,0,0,0.25)] backdrop-blur">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[rgba(124,58,237,0.25)] bg-[rgba(124,58,237,0.10)] text-[#c4b5fd]">
        <Icon className="h-5 w-5" strokeWidth={1.6} />
      </div>
      <div className="text-center">
        <div className="text-[14px] font-medium text-[var(--text)]">{label}</div>
        {sub ? <div className="mt-1 text-[11px] text-[var(--text-muted)]">{sub}</div> : null}
      </div>
    </div>
  );
}

function Connector({ vertical = false }: { vertical?: boolean }) {
  if (vertical) {
    return (
      <div className="relative flex h-10 w-px items-center justify-center self-center">
        <svg className="h-10 w-6 overflow-visible" viewBox="0 0 24 40" fill="none" aria-hidden="true">
          <line x1="12" y1="0" x2="12" y2="40" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          <circle r="2.5" fill="#a78bfa">
            <animateMotion dur="2.4s" repeatCount="indefinite" path="M12 0 L12 40" />
          </circle>
          <circle r="2.5" fill="#60a5fa">
            <animateMotion dur="2.4s" begin="1.2s" repeatCount="indefinite" path="M12 0 L12 40" />
          </circle>
        </svg>
      </div>
    );
  }
  return (
    <div className="relative hidden h-px min-w-[28px] flex-1 items-center lg:flex">
      <svg className="h-6 w-full overflow-visible" viewBox="0 0 100 24" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <line x1="0" y1="12" x2="100" y2="12" stroke="rgba(255,255,255,0.14)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <circle r="2.5" fill="#a78bfa">
          <animateMotion dur="2.2s" repeatCount="indefinite" path="M0 12 L100 12" />
        </circle>
        <circle r="2.5" fill="#60a5fa">
          <animateMotion dur="2.2s" begin="1.1s" repeatCount="indefinite" path="M0 12 L100 12" />
        </circle>
      </svg>
    </div>
  );
}

export function ArchitectureFlow() {
  return (
    <section id="how-it-works" className="section-pad scroll-mt-24">
      <div className="container-page">
        <div className="reveal max-w-[680px]" data-reveal>
          <p className="section-kicker">How it works</p>
          <h2 className="section-heading">From API call to inbox, visibly.</h2>
          <p className="section-sub">
            Dispatchr accepts the request fast, queues delivery safely, and gives
            you full visibility into what happened.
          </p>
        </div>

        <div className="reveal mt-14 surface-card overflow-hidden p-6 sm:p-8 lg:p-10" data-reveal style={{ transitionDelay: "80ms" }}>
          {/* Desktop flow */}
          <div className="hidden lg:block">
            <div className="flex items-center">
              <Node icon={Globe} label="Your app" sub="SDK / curl" />
              <Connector />
              <Node icon={Server} label="API" sub="Validate + store" />
              <Connector />
              <Node icon={Layers} label="Queue" sub="pg-boss" />
              <Connector />
              <Node icon={Webhook} label="Worker" sub="Send + events" />
              <Connector />
              <Node icon={Server} label="Provider" sub="SMTP / SES" />
              <Connector />
              <Node icon={Inbox} label="Inbox" sub="Delivered" />
            </div>

            <div className="mt-8 grid grid-cols-6">
              <div />
              <div className="relative flex flex-col items-center">
                <svg className="h-14 w-40 overflow-visible" viewBox="0 0 160 56" fill="none" aria-hidden="true">
                  <path d="M80 0 L80 24 L80 56" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
                  <circle r="2.5" fill="#a78bfa">
                    <animateMotion dur="2.4s" repeatCount="indefinite" path="M80 0 L80 56" />
                  </circle>
                </svg>
                <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[rgba(12,12,16,0.92)] px-4 py-3 text-[13px] text-[var(--text-muted)]">
                  <Database className="h-4 w-4 text-[#93c5fd]" />
                  <span>Database</span>
                </div>
              </div>
              <div />
              <div className="relative flex flex-col items-center">
                <svg className="h-14 w-40 overflow-visible" viewBox="0 0 160 56" fill="none" aria-hidden="true">
                  <path d="M80 0 L80 24 L140 24 L140 56" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
                  <circle r="2.5" fill="#60a5fa">
                    <animateMotion dur="2.6s" repeatCount="indefinite" path="M80 0 L80 24 L140 24 L140 56" />
                  </circle>
                </svg>
                <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[rgba(12,12,16,0.92)] px-4 py-3 text-[13px] text-[var(--text-muted)]">
                  <Webhook className="h-4 w-4 text-[#c4b5fd]" />
                  <span>Webhooks</span>
                </div>
              </div>
              <div />
              <div />
            </div>
          </div>

          {/* Mobile flow */}
          <div className="flex flex-col items-center lg:hidden">
            <Node icon={Globe} label="Your app" sub="SDK / curl" />
            <Connector vertical />
            <Node icon={Server} label="API" sub="Validate + store" />
            <div className="my-1 flex items-center gap-3 self-stretch justify-center">
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[rgba(12,12,16,0.92)] px-4 py-3 text-[13px] text-[var(--text-muted)]">
                <Database className="h-4 w-4 text-[#93c5fd]" />
                <span>Database</span>
              </div>
            </div>
            <Connector vertical />
            <Node icon={Layers} label="Queue" sub="pg-boss" />
            <Connector vertical />
            <Node icon={Webhook} label="Worker" sub="Send + events" />
            <div className="my-1 flex items-center gap-3 self-stretch justify-center">
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[rgba(12,12,16,0.92)] px-4 py-3 text-[13px] text-[var(--text-muted)]">
                <Webhook className="h-4 w-4 text-[#c4b5fd]" />
                <span>Webhooks</span>
              </div>
            </div>
            <Connector vertical />
            <Node icon={Server} label="Provider" sub="SMTP / SES" />
            <Connector vertical />
            <Node icon={Inbox} label="Inbox" sub="Delivered" />
          </div>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-5">
          {steps.map((step, i) => (
            <div
              key={step.title}
              className="reveal"
              data-reveal
              style={{ transitionDelay: `${i * 70}ms` }}
            >
              <div className="mb-3 flex h-7 w-7 items-center justify-center rounded-full border border-[rgba(124,58,237,0.35)] bg-[rgba(124,58,237,0.10)] font-mono text-[12px] text-[#c4b5fd]">
                {i + 1}
              </div>
              <h3 className="text-[15px] font-semibold leading-6 text-[var(--text)]">{step.title}</h3>
              <p className="mt-2 text-[14px] leading-7 text-[var(--text-muted)]">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
