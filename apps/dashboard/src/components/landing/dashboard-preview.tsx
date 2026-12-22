"use client";

const rows = [
  { to: "alex@acme.com", status: "Delivered", subject: "Welcome to Acme", id: "eml_7k2m9p", time: "2 min ago", color: "#46c48a", bg: "rgba(70,196,138,0.10)", border: "rgba(70,196,138,0.25)" },
  { to: "jordan@acme.com", status: "Sent", subject: "Your invoice is ready", id: "eml_3n8q1r", time: "8 min ago", color: "#46c48a", bg: "rgba(70,196,138,0.10)", border: "rgba(70,196,138,0.25)" },
  { to: "sam@acme.com", status: "Queued", subject: "Password reset", id: "eml_9x4t2w", time: "just now", color: "#e5a23d", bg: "rgba(229,162,61,0.10)", border: "rgba(229,162,61,0.25)" },
  { to: "taylor@acme.com", status: "Failed", subject: "Weekly report", id: "eml_1b6c5v", time: "1 hr ago", color: "#e06262", bg: "rgba(224,98,98,0.10)", border: "rgba(224,98,98,0.25)" },
  { to: "morgan@acme.com", status: "Delivered", subject: "Verify your email", id: "eml_5h7j8k", time: "3 hr ago", color: "#46c48a", bg: "rgba(70,196,138,0.10)", border: "rgba(70,196,138,0.25)" },
];

export function DashboardPreview() {
  return (
    <section className="section-pad scroll-mt-24">
      <div className="container-page">
        <div className="reveal mx-auto max-w-[700px] text-center" data-reveal>
          <p className="section-kicker justify-center">The dashboard</p>
          <h2 className="section-heading">See every message. Know what happened.</h2>
          <p className="section-sub mx-auto">
            A calm, real-time view of your emails, domains, keys, and webhooks —
            running on your own machine.
          </p>
        </div>

        <div className="reveal mx-auto mt-14 max-w-[1040px]" data-reveal style={{ transitionDelay: "100ms" }}>
          <div className="relative">
            <div className="pointer-events-none absolute -inset-x-10 -top-10 bottom-10 -z-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.22),rgba(59,130,246,0.08)_40%,transparent_70%)] blur-2xl" />
            <div className="dashboard-preview-frame overflow-hidden rounded-[20px] border border-[rgba(255,255,255,0.10)] bg-[#0b0b0f] shadow-[0_30px_100px_rgba(0,0,0,0.55)]">
              <div className="flex items-center gap-2 border-b border-[var(--border)] bg-[rgba(255,255,255,0.02)] px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
                <span className="ml-3 font-mono text-[12px] text-[var(--text-muted)]">localhost:3000/dashboard/emails</span>
              </div>
              <div className="flex min-h-[420px]">
                <div className="hidden w-[200px] shrink-0 border-r border-[var(--border)] bg-[rgba(255,255,255,0.015)] p-4 md:block">
                  <div className="mb-6 flex items-center gap-2 px-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[rgba(255,255,255,0.04)] font-mono text-[10px] text-[var(--text)]">D</span>
                    <span className="text-[13px] font-medium text-[var(--text)]">Dispatchr</span>
                  </div>
                  <div className="space-y-1">
                    {[
                      { label: "Overview", active: false },
                      { label: "Emails", active: true },
                      { label: "Domains", active: false },
                      { label: "API Keys", active: false },
                      { label: "Webhooks", active: false },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className={`relative rounded-[8px] px-3 py-2 text-[13px] ${item.active ? "bg-[rgba(124,58,237,0.12)] text-[var(--text)]" : "text-[var(--text-muted)]"}`}
                      >
                        {item.active && <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-[#a78bfa]" />}
                        <span className={item.active ? "ml-1" : ""}>{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="min-w-0 flex-1 p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-[var(--text)]">Emails</h3>
                        <span className="inline-flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success)] opacity-60" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--success)]" />
                          </span>
                          Live
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] text-[var(--text-muted)]">View and inspect messages sent through this workspace.</p>
                    </div>
                    <div className="hidden h-9 items-center rounded-[9px] bg-[#fafafa] px-4 text-[13px] font-medium text-[#0a0a0a] sm:inline-flex">
                      Send test email
                    </div>
                  </div>

                  <div className="mt-6 overflow-hidden rounded-[12px] border border-[var(--border)]">
                    <div className="grid grid-cols-[minmax(0,1.1fr)_110px_minmax(0,1.2fr)_120px_90px] gap-4 border-b border-[var(--border)] bg-[rgba(255,255,255,0.02)] px-4 py-3 text-[12px] text-[var(--text-muted)]">
                      <div>To</div>
                      <div>Status</div>
                      <div>Subject</div>
                      <div className="hidden sm:block">ID</div>
                      <div className="text-right">Sent</div>
                    </div>
                    {rows.map((row) => (
                      <div key={row.id} className="grid grid-cols-[minmax(0,1.1fr)_110px_minmax(0,1.2fr)_120px_90px] items-center gap-4 border-b border-[var(--border)] px-4 py-3.5 text-[13px] last:border-b-0">
                        <div className="truncate text-[var(--text)]">{row.to}</div>
                        <div>
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                            style={{ color: row.color, background: row.bg, borderColor: row.border }}
                          >
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: row.color }} />
                            {row.status}
                          </span>
                        </div>
                        <div className="truncate text-[var(--text-muted)]">{row.subject}</div>
                        <div className="hidden truncate font-mono text-[12px] text-[#71717a] sm:block">{row.id}</div>
                        <div className="text-right text-[13px] text-[var(--text-muted)]">{row.time}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        .dashboard-preview-frame {
          transform: perspective(1600px) rotateX(6deg);
          transform-origin: center top;
          transition: transform 500ms cubic-bezier(0.16, 1, 0.3, 1);
        }
        .dashboard-preview-frame:hover {
          transform: perspective(1600px) rotateX(0deg);
        }
        @media (max-width: 768px) {
          .dashboard-preview-frame {
            transform: none;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .dashboard-preview-frame {
            transform: none !important;
            transition: none !important;
          }
        }
      `}</style>
    </section>
  );
}
