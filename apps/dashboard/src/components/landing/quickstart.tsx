"use client";

import { CopyButton } from "@/components/copy-button";

const steps = [
  {
    num: "01",
    dot: "#c96f4b",
    title: "Clone and configure",
    description: "Grab the repo and copy the example environment file.",
    command: `git clone https://github.com/AdityaKumar1511/dispatchr.git
cd dispatchr
cp .env.example .env`,
  },
  {
    num: "02",
    dot: "#2752e7",
    title: "Start the stack",
    description: "Bring up API, worker, dashboard, Postgres, and Mailpit.",
    command: `docker compose up --build

# Run migrations once:
pnpm install && pnpm db:migrate`,
  },
  {
    num: "03",
    dot: "#8fb070",
    title: "Send your first email",
    description: "Create an API key in the dashboard, then send a request.",
    command: `curl -X POST http://localhost:3001/emails \\
  -H "Authorization: Bearer re_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{"from":"hi@example.com","to":["you@example.com"],"subject":"Hi","html":"<p>Works!</p>"}'`,
  },
];

export function Quickstart() {
  return (
    <section id="quickstart" className="section-fit scroll-mt-12 bg-[#fafbfc]">
      <div className="container-page">
        <div className="reveal max-w-[540px]" data-reveal>
          <p className="section-kicker">Self-host quickstart</p>
          <h2 className="section-heading">Up and sending in minutes.</h2>
          <p className="section-sub">
            Three steps to run Dispatchr locally with Docker Compose.
          </p>
        </div>

        <div className="mt-7 grid gap-4 lg:grid-cols-3">
          {steps.map((step, i) => (
            <div
              key={step.title}
              className="reveal surface-card flex flex-col overflow-hidden"
              data-reveal
              style={{ transitionDelay: `${i * 55}ms` }}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#eaedf1] p-4">
                <div>
                  <div className="mb-2 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#667080]">
                    <span className="h-2 w-2 rounded-full" style={{ background: step.dot }} />
                    {step.num}
                  </div>
                  <h3 className="text-[13.5px] font-semibold text-[#0f141c]">{step.title}</h3>
                  <p className="mt-1 text-[12px] leading-[1.45] text-[#667080]">{step.description}</p>
                </div>
                <CopyButton
                  value={step.command}
                  label={`Copy step ${i + 1}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#e5e8ee] bg-[#f7f8fa] text-[#667080] transition-colors hover:border-[#cbd2dc] hover:text-[#0f141c]"
                />
              </div>
              <div className="code-surface flex-1 overflow-x-auto p-3.5">
                <pre className="font-mono text-[11px] leading-[1.6] text-[#e6ebf2]">
                  <code>{step.command}</code>
                </pre>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
