"use client";

import { ArrowRight, Search } from "lucide-react";
import { BrandMark } from "./navbar";

const rows = [
  { to: "alex@acme.com", status: "Delivered", subject: "Welcome to Acme", time: "2m", dot: "#1f9d6c", bg: "rgba(31,157,108,0.10)", text: "#1d7a56" },
  { to: "jordan@acme.com", status: "Sent", subject: "Your invoice is ready", time: "8m", dot: "#2752e7", bg: "rgba(39,82,231,0.10)", text: "#1e42b8" },
  { to: "sam@acme.com", status: "Queued", subject: "Password reset", time: "now", dot: "#c27d16", bg: "rgba(194,125,22,0.12)", text: "#8f5b0d" },
  { to: "taylor@acme.com", status: "Failed", subject: "Weekly report", time: "1h", dot: "#d14343", bg: "rgba(209,67,67,0.10)", text: "#a12d2d" },
];

export function DashboardPreview() {
  return (
    <section className="section-fit scroll-mt-12 bg-white">
      <div className="container-page">
        <div className="reveal mx-auto max-w-[540px] text-center" data-reveal>
          <p className="section-kicker justify-center">The dashboard</p>
          <h2 className="section-heading">See every message. Know what happened.</h2>
          <p className="section-sub mx-auto">
            A calm, real-time workspace for emails, domains, keys, and webhooks.
          </p>
        </div>

        <div className="reveal mx-auto mt-6 max-w-[920px]" data-reveal style={{ transitionDelay: "70ms" }}>
          <div className="flex overflow-hidden rounded-[20px] border border-[#e5e8ee] bg-[#f7f8fa] shadow-[0_24px_60px_rgba(15,20,28,0.08)]">
            {/* Clean sidebar */}
            <div className="hidden w-[196px] shrink-0 border-r border-[#eaedf1] bg-[#f9fafc] p-3.5 md:block">
              <div className="mb-4 flex items-center gap-1.5 px-1">
                <BrandMark />
                <span className="text-[13.5px] font-bold tracking-[-0.02em] text-[#0f141c]">dispatchr</span>
              </div>
              <div className="mb-1 px-2 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#8c95a4]">Overview</div>
              <div className="space-y-0.5">
                {[
                  { label: "Dashboard", count: "340", active: true },
                  { label: "Emails", count: "18", active: false },
                  { label: "Domains", count: "3", active: false },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`flex items-center justify-between rounded-[9px] px-2.5 py-1.5 text-[11.5px] font-medium ${
                      item.active ? "nav-pill-active" : "text-[#667080]"
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="ui-count-pill text-[9.5px]">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right content */}
            <div className="min-w-0 flex-1 bg-white p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[18px] font-bold tracking-[-0.025em] text-[#0f141c]">Dashboard</h3>
                  <p className="text-[11px] text-[#667080]">All your deliveries and events in one place.</p>
                </div>
                <span className="ui-btn-primary h-7 px-3 text-[11px]">Send test</span>
              </div>

              <div className="mt-3.5 flex items-end justify-between gap-3 rounded-[14px] border border-[#eaedf1] bg-[#f8f9fc] p-4">
                <div>
                  <div className="text-[11.5px] font-medium text-[#667080]">Deliveries</div>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="text-[36px] font-bold leading-none tracking-[-0.04em] text-[#0f141c]">
                      340
                    </span>
                    <span className="ui-badge-mint">↑ 98.4%</span>
                  </div>
                </div>
                <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#dce1e8] bg-white px-3 text-[11px] font-medium text-[#0f141c]">
                  See Report <ArrowRight className="h-3 w-3" />
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-b border-[#eaedf1]">
                <div className="flex items-center gap-4 text-[11.5px] font-medium">
                  <span className="border-b-2 border-[#0f141c] pb-1.5 text-[#0f141c]">Emails</span>
                  <span className="pb-1.5 text-[#8c95a4]">Events</span>
                  <span className="pb-1.5 text-[#8c95a4]">Webhooks</span>
                </div>
                <div className="mb-1 hidden items-center gap-1.5 rounded-full border border-[#eaedf1] bg-[#f6f7f9] px-2.5 py-1 text-[10.5px] text-[#8c95a4] sm:flex">
                  <Search className="h-3 w-3" />
                  <span>Search...</span>
                </div>
              </div>

              <div className="mt-2.5 overflow-hidden rounded-[12px] border border-[#eaedf1]">
                {rows.map((row) => (
                  <div
                    key={row.to}
                    className="grid grid-cols-[minmax(0,1fr)_82px_40px] items-center gap-2.5 border-b border-[#f0f2f5] px-3 py-2 text-[11.5px] last:border-b-0 sm:grid-cols-[minmax(0,1fr)_82px_minmax(0,1fr)_40px] sm:gap-3"
                  >
                    <span className="truncate font-medium text-[#0f141c]">{row.to}</span>
                    <span
                      className="inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{ background: row.bg, color: row.text }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: row.dot }} />
                      {row.status}
                    </span>
                    <span className="hidden truncate text-[#667080] sm:block">{row.subject}</span>
                    <span className="text-right font-mono text-[10.5px] text-[#8c95a4]">{row.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
