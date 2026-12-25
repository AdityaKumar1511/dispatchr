"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Globe,
  KeyRound,
  Mail,
  ShieldBan,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface OverviewData {
  counts: {
    total: number;
    queued: number;
    sent: number;
    delivered: number;
    bounced: number;
    complained: number;
    failed: number;
    suppressed: number;
  };
  series: Array<{
    date: string;
    label: string;
    sent: number;
    failed: number;
    suppressed: number;
    queued: number;
    total: number;
  }>;
  resources: {
    domains: number;
    apiKeys: number;
    suppressions: number;
  };
  provider: string;
}

export function OverviewView() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/dashboard/overview", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as OverviewData;
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load overview.");
      }
    }
    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const counts = data?.counts ?? { total: 0, queued: 0, sent: 0, delivered: 0, bounced: 0, complained: 0, failed: 0, suppressed: 0 };
  const series = data?.series ?? [];
  const maxDayTotal = Math.max(1, ...series.map((d) => d.total));
  const sentTotal = counts.sent + counts.delivered;
  const failedTotal = counts.failed + counts.bounced + counts.complained;
  const successRate = counts.total > 0 ? Math.round((sentTotal / counts.total) * 100) : 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[20px] font-bold leading-tight tracking-[-0.025em] text-[#0f141c]">Dashboard</h1>
          <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
            Delivery volume and status across your workspace.
          </p>
        </div>
        <Link href="/dashboard/emails" className="ui-btn-secondary h-8 w-fit px-3 text-[12px]">
          View emails <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {error ? (
        <div className="rounded-[10px] border border-[rgba(209,67,67,0.28)] bg-[rgba(209,67,67,0.08)] px-3.5 py-2 text-[12px] text-[#8e2828]">
          Failed to load overview: {error}
        </div>
      ) : null}

      {/* Compact hero KPI + 2x2 metric grid */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="surface-card flex flex-col justify-between p-4">
          <div>
            <div className="text-[12px] font-medium text-[var(--text-soft)]">Deliveries</div>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="text-[38px] font-bold leading-none tracking-[-0.04em] text-[#0f141c]">
                {sentTotal.toLocaleString()}
              </span>
              <span className="ui-badge-mint">
                {counts.total > 0 ? `↑ ${successRate}%` : "0%"}
              </span>
            </div>
            <p className="mt-1.5 text-[11.5px] text-[var(--text-muted)]">
              {counts.total > 0
                ? `${sentTotal.toLocaleString()} sent or delivered out of ${counts.total.toLocaleString()} total emails.`
                : "No emails sent yet. Send a test email to see live metrics."}
            </p>
          </div>
          <div className="mt-3">
            <Link
              href="/dashboard/emails"
              className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#dce1e8] bg-white px-3 text-[11.5px] font-medium text-[#0f141c] shadow-sm transition-colors hover:bg-[#f6f7f9]"
            >
              See Report <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <MetricCard label="Failed" value={failedTotal} icon={<AlertTriangle className="h-3.5 w-3.5 text-[var(--danger)]" />} hint="Bounced / complained" />
          <MetricCard label="Queued" value={counts.queued} icon={<Clock className="h-3.5 w-3.5 text-[var(--warning)]" />} hint="Pending pickup" />
          <MetricCard label="Suppressed" value={counts.suppressed} icon={<ShieldBan className="h-3.5 w-3.5 text-[var(--text-muted)]" />} hint="Blocked recipients" />
          <MetricCard label="Total" value={counts.total} icon={<CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />} hint={`Provider: ${data?.provider ?? "smtp"}`} />
        </div>
      </div>

      {/* Compact 7-day volume chart */}
      <section className="surface-card overflow-hidden">
        <div className="flex flex-col gap-1.5 border-b border-[var(--border)] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[12.5px] font-semibold text-[#0f141c]">Last 7 days</h2>
            <p className="text-[10.5px] text-[var(--text-muted)]">Daily email volume (UTC).</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-[var(--text-muted)]">
            <Legend color="bg-[var(--success)]" label="Sent" />
            <Legend color="bg-[var(--danger)]" label="Failed" />
            <Legend color="bg-[#888a8f]" label="Suppressed" />
            <Legend color="bg-[#c08322]" label="Queued" />
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="grid h-28 grid-cols-7 items-end gap-2">
            {series.length === 0 ? (
              <div className="col-span-7 flex h-full items-center justify-center text-[12px] text-[var(--text-muted)]">Loading...</div>
            ) : (
              series.map((day) => {
                const totalPct = Math.max(day.total > 0 ? 8 : 3, Math.round((day.total / maxDayTotal) * 100));
                const sentPct = day.total > 0 ? (day.sent / day.total) * 100 : 0;
                const failedPct = day.total > 0 ? (day.failed / day.total) * 100 : 0;
                const supPct = day.total > 0 ? (day.suppressed / day.total) * 100 : 0;
                const queuedPct = day.total > 0 ? (day.queued / day.total) * 100 : 0;
                return (
                  <div key={day.date} className="flex h-full flex-col items-center justify-end gap-1" title={`${day.date}: ${day.total} total`}>
                    <span className="font-mono text-[10px] leading-none text-[var(--text-muted)]">{day.total}</span>
                    <div className="flex h-20 w-full max-w-[40px] items-end rounded-[6px] border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
                      <div style={{ height: `${totalPct}%` }} className="flex w-full flex-col-reverse overflow-hidden rounded-[4px]">
                        {day.total === 0 ? (
                          <div className="h-full w-full bg-black/[0.06]" />
                        ) : (
                          <>
                            {sentPct > 0 && <div style={{ height: `${sentPct}%` }} className="w-full bg-[var(--success)]" />}
                            {queuedPct > 0 && <div style={{ height: `${queuedPct}%` }} className="w-full bg-[#c08322]" />}
                            {supPct > 0 && <div style={{ height: `${supPct}%` }} className="w-full bg-[#888a8f]" />}
                            {failedPct > 0 && <div style={{ height: `${failedPct}%` }} className="w-full bg-[var(--danger)]" />}
                          </>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] leading-none text-[var(--text-muted)]">{day.label}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        <ResourceCard href="/dashboard/domains" icon={<Globe className="h-3.5 w-3.5" />} label="Domains" value={data?.resources.domains ?? 0} description="Sending domains and DNS guidance." />
        <ResourceCard href="/dashboard/api-keys" icon={<KeyRound className="h-3.5 w-3.5" />} label="API keys" value={data?.resources.apiKeys ?? 0} description="Scoped keys for API authentication." />
        <ResourceCard href="/dashboard/suppressions" icon={<Mail className="h-3.5 w-3.5" />} label="Suppressions" value={data?.resources.suppressions ?? 0} description="Addresses blocked before delivery." />
      </div>
    </div>
  );
}

function MetricCard({ label, value, icon, hint }: { label: string; value: number; icon: React.ReactNode; hint: string }) {
  return (
    <div className="surface-card flex flex-col justify-between p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[var(--text-muted)]">{label}</span>
        {icon}
      </div>
      <div className="mt-1.5 text-[20px] font-bold leading-none tracking-[-0.02em] text-[#0f141c]">
        {value.toLocaleString()}
      </div>
      <div className="mt-1 text-[10.5px] text-[var(--text-faint)]">{hint}</div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-[2px] ${color}`} />
      {label}
    </span>
  );
}

function ResourceCard({ href, icon, label, value, description }: { href: string; icon: React.ReactNode; label: string; value: number; description: string }) {
  return (
    <Link href={href} className="surface-card lift block p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#0f141c]">
          <span className="text-[var(--text-muted)]">{icon}</span>
          {label}
        </span>
        <span className="ui-count-pill">{value}</span>
      </div>
      <p className="mt-1 text-[11px] text-[var(--text-muted)]">{description}</p>
    </Link>
  );
}
