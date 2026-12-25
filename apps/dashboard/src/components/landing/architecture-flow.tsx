"use client";

import { Database, Globe, Inbox, Layers, Server, Webhook } from "lucide-react";

const steps = [
  {
    title: "App calls the API",
    body: "Send a familiar HTTP request with from, to, subject, and html.",
    dot: "#c96f4b",
  },
  {
    title: "Validate & store",
    body: "Checks idempotency and rate limits, saves to Postgres, responds fast.",
    dot: "#8c95a4",
  },
  {
    title: "Queue the job",
    body: "pg-boss persists jobs for reliable retries without blocking.",
    dot: "#2752e7",
  },
  {
    title: "Worker sends via BYO-SMTP",
    body: "Decrypts each workspace's SMTP relay and sends with automatic retries.",
    dot: "#2752e7",
  },
  {
    title: "Log & notify",
    body: "Records delivery events and fires signed webhooks to your app.",
    dot: "#8fb070",
  },
];

function Node({
  icon: Icon,
  label,
  sub,
  tint,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  sub?: string;
  tint: string;
}) {
  return (
    <div className="relative z-10 flex min-w-[104px] flex-col items-center gap-2 rounded-[14px] border border-[#eaedf1] bg-white px-3 py-3 shadow-[0_6px_18px_rgba(15,20,28,0.05)]">
      <div
        className="flex h-8 w-8 items-center justify-center rounded-[10px] text-white"
        style={{ background: tint }}
      >
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <div className="text-center">
        <div className="text-[12px] font-semibold leading-tight text-[#0f141c]">{label}</div>
        {sub ? <div className="mt-0.5 text-[10px] text-[#8c95a4]">{sub}</div> : null}
      </div>
    </div>
  );
}

function Connector({ vertical = false }: { vertical?: boolean }) {
  if (vertical) {
    return <div className="h-6 w-px self-center bg-[#dce1e8]" />;
  }
  return (
    <div className="relative hidden h-px min-w-[16px] flex-1 items-center lg:flex">
      <svg className="h-4 w-full overflow-visible" viewBox="0 0 100 16" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <line x1="0" y1="8" x2="100" y2="8" stroke="#dce1e8" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
        <circle r="2.5" fill="#2c5ef6">
          <animateMotion dur="2.2s" repeatCount="indefinite" path="M0 8 L100 8" />
        </circle>
      </svg>
    </div>
  );
}

export function ArchitectureFlow() {
  return (
    <section id="how-it-works" className="section-fit scroll-mt-12 bg-[#fafbfc]">
      <div className="container-page">
        <div className="reveal max-w-[540px]" data-reveal>
          <p className="section-kicker">How it works</p>
          <h2 className="section-heading">From API call to inbox, visibly.</h2>
          <p className="section-sub">
            Fast intake, durable Postgres queue, and transparent delivery logs.
          </p>
        </div>

        <div className="reveal mt-7 rounded-[20px] border border-[#eaedf1] bg-white p-5 shadow-[0_10px_30px_rgba(15,20,28,0.04)] lg:p-7" data-reveal style={{ transitionDelay: "60ms" }}>
          <div className="hidden lg:block">
            <div className="flex items-center">
              <Node icon={Globe} label="Your app" sub="SDK / curl" tint="#0f141c" />
              <Connector />
              <Node icon={Server} label="API" sub="Hono" tint="#c96f4b" />
              <Connector />
              <Node icon={Layers} label="Queue" sub="pg-boss" tint="#7b8394" />
              <Connector />
              <Node icon={Webhook} label="Worker" sub="Send + events" tint="#2752e7" />
              <Connector />
              <Node icon={Server} label="SMTP" sub="Mailpit / relay" tint="#8fb070" />
              <Connector />
              <Node icon={Inbox} label="Inbox" sub="Delivered" tint="#1f9d6c" />
            </div>

            <div className="mt-5 flex items-center justify-center gap-4">
              <div className="flex items-center gap-2 rounded-full border border-[#eaedf1] bg-[#f7f8fa] px-3.5 py-1.5 text-[11.5px] font-medium text-[#363d49]">
                <Database className="h-3.5 w-3.5 text-[#2c5ef6]" />
                Postgres storage & queue
              </div>
              <div className="flex items-center gap-2 rounded-full border border-[#eaedf1] bg-[#f7f8fa] px-3.5 py-1.5 text-[11.5px] font-medium text-[#363d49]">
                <Webhook className="h-3.5 w-3.5 text-[#8fb070]" />
                Signed webhook deliveries
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center lg:hidden">
            <Node icon={Globe} label="Your app" sub="SDK / curl" tint="#0f141c" />
            <Connector vertical />
            <Node icon={Server} label="API" sub="Hono" tint="#c96f4b" />
            <Connector vertical />
            <Node icon={Layers} label="Queue" sub="pg-boss" tint="#7b8394" />
            <Connector vertical />
            <Node icon={Webhook} label="Worker" sub="Send + events" tint="#2752e7" />
            <Connector vertical />
            <Node icon={Server} label="SMTP" sub="Mailpit / relay" tint="#8fb070" />
            <Connector vertical />
            <Node icon={Inbox} label="Inbox" sub="Delivered" tint="#1f9d6c" />
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-5">
          {steps.map((step, i) => (
            <div key={step.title} className="reveal" data-reveal style={{ transitionDelay: `${i * 45}ms` }}>
              <div
                className="mb-2 flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-semibold text-white"
                style={{ background: step.dot }}
              >
                {i + 1}
              </div>
              <h3 className="text-[12.5px] font-semibold text-[#0f141c]">{step.title}</h3>
              <p className="mt-1 text-[12px] leading-[1.5] text-[#667080]">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
