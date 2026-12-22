"use client";

import {
  AlertTriangle,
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text)]">Overview</h1>
          <p className="mt-2 text-[14px] leading-7 text-[var(--text-muted)]">Delivery volume and workspace status for your workspace.</p>
        </div>
        <Link href="/dashboard/emails" className="ui-btn-secondary">View emails</Link>
      </div>

      {error ? (
        <div className="rounded-md border border-[rgba(224,98,98,0.28)] bg-[rgba(224,98,98,0.08)] px-4 py-3 text-[13px] text-[#f0a0a0]">
          Failed to load overview: {error}
        </div>
      ) : null}

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Sent" value={sentTotal} icon={<CheckCircle2 className="h-4 w-4 text-[var(--success)]" />} hint={counts.total > 0 ? `${Math.round((sentTotal / counts.total) * 100)}% of ${counts.total}` : "No emails yet"} />
        <MetricCard label="Failed" value={failedTotal} icon={<AlertTriangle className="h-4 w-4 text-[var(--danger)]" />} hint="Includes bounced and complained" />
        <MetricCard label="Suppressed" value={counts.suppressed} icon={<ShieldBan className="h-4 w-4 text-[var(--text-muted)]" />} hint="Blocked before delivery" />
        <MetricCard label="Queued" value={counts.queued} icon={<Clock className="h-4 w-4 text-[var(--warning)]" />} hint="Pending worker pickup" />
      </div>

      <section className="surface-card rounded-[16px] bg-[var(--bg)]">
        <div className="flex flex-col gap-2 border-b border-[var(--border)] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[13px] font-medium text-[var(--text)]">Last 7 days</h2>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">Daily email volume (UTC).</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--text-muted)]">
            <Legend color="bg-[var(--success)]" label="Sent" />
            <Legend color="bg-[var(--danger)]" label="Failed" />
            <Legend color="bg-[#8a8a8a]" label="Suppressed" />
            <Legend color="bg-[var(--warning)]" label="Queued" />
          </div>
        </div>
        <div className="p-6">
          <div className="grid h-52 grid-cols-7 items-end gap-3">
            {series.length === 0 ? (
              <div className="col-span-7 flex h-full items-center justify-center text-[13px] text-[var(--text-muted)]">Loading...</div>
            ) : (
              series.map((day) => {
                const totalPct = Math.max(day.total > 0 ? 6 : 2, Math.round((day.total / maxDayTotal) * 100));
                const sentPct = day.total > 0 ? (day.sent / day.total) * 100 : 0;
                const failedPct = day.total > 0 ? (day.failed / day.total) * 100 : 0;
                const supPct = day.total > 0 ? (day.suppressed / day.total) * 100 : 0;
                const queuedPct = day.total > 0 ? (day.queued / day.total) * 100 : 0;
                return (
                  <div key={day.date} className="flex h-full flex-col items-center justify-end gap-2" title={`${day.date}: ${day.total} total`}>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">{day.total}</span>
                    <div className="flex h-40 w-full max-w-[52px] items-end rounded-sm border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
                      <div style={{ height: `${totalPct}%` }} className="flex w-full flex-col-reverse overflow-hidden rounded-[2px]">
                        {day.total === 0 ? (
                          <div className="h-full w-full bg-[rgba(255,255,255,0.04)]" />
                        ) : (
                          <>
                            {sentPct > 0 && <div style={{ height: `${sentPct}%` }} className="w-full bg-[var(--success)]" />}
                            {queuedPct > 0 && <div style={{ height: `${queuedPct}%` }} className="w-full bg-[var(--warning)]" />}
                            {supPct > 0 && <div style={{ height: `${supPct}%` }} className="w-full bg-[#8a8a8a]" />}
                            {failedPct > 0 && <div style={{ height: `${failedPct}%` }} className="w-full bg-[var(--danger)]" />}
                          </>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">{day.label}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-3">
        <ResourceCard href="/dashboard/domains" icon={<Globe className="h-4 w-4" />} label="Domains" value={data?.resources.domains ?? 0} description="Manage sending domains and DNS records." />
        <ResourceCard href="/dashboard/api-keys" icon={<KeyRound className="h-4 w-4" />} label="API keys" value={data?.resources.apiKeys ?? 0} description="Create and manage API keys." />
        <ResourceCard href="/dashboard/suppressions" icon={<Mail className="h-4 w-4" />} label="Suppressions" value={data?.resources.suppressions ?? 0} description="Addresses blocked from receiving email." />
      </div>
    </div>
  );
}

function MetricCard({ label, value, icon, hint }: { label: string; value: number; icon: React.ReactNode; hint: string }) {
  return (
    <div className="surface-card rounded-[16px] bg-[var(--bg)] p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] text-[var(--text-muted)]">{label}</span>
        {icon}
      </div>
      <div className="mt-4 text-[30px] font-semibold tracking-[-0.02em] text-[var(--text)]">{value.toLocaleString()}</div>
      <div className="mt-1 text-[12px] text-[var(--text-muted)]">{hint}</div>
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
    <Link href={href} className="surface-card lift rounded-[16px] bg-[var(--bg)] p-6 transition-colors hover:bg-[var(--surface)]">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--text)]">
          <span className="text-[var(--text-muted)]">{icon}</span>
          {label}
        </span>
        <span className="font-mono text-[13px] text-[var(--text-muted)]">{value}</span>
      </div>
      <p className="mt-2 text-[12px] text-[var(--text-muted)]">{description}</p>
    </Link>
  );
}
