"use client";

import {
  AlertTriangle,
  ArrowUpRight,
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
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/dashboard/overview", {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as OverviewData;
        if (active) setData(json);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load overview.",
          );
        }
      }
    }
    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (error) {
    return (
      <div className="rounded border border-red-400/35 bg-red-500/10 p-4 font-mono text-xs text-red-200">
        Failed to load telemetry: {error}
      </div>
    );
  }

  const counts = data?.counts ?? {
    total: 0,
    queued: 0,
    sent: 0,
    delivered: 0,
    bounced: 0,
    complained: 0,
    failed: 0,
    suppressed: 0,
  };
  const series = data?.series ?? [];
  const maxDayTotal = Math.max(1, ...series.map((d) => d.total));
  const sentTotal = counts.sent + counts.delivered;
  const failedTotal = counts.failed + counts.bounced + counts.complained;
  const hoveredDay = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-400">
            01 // SYSTEM TELEMETRY
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Dispatch Overview
          </h1>
        </div>
        <Link
          href="/emails"
          className="inline-flex items-center gap-1.5 self-start rounded border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs text-emerald-200 transition hover:bg-emerald-500/20"
        >
          OPEN LIVE STREAM
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Primary KPI cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded border border-white/[0.08] bg-[#0b0e14] p-4">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            <span>Sent / Delivered</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-emerald-300">
            {sentTotal.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">
            {counts.total > 0
              ? `${Math.round((sentTotal / counts.total) * 100)}% of ${counts.total} dispatches`
              : "Awaiting first dispatch"}
          </div>
        </div>

        <div className="rounded border border-white/[0.08] bg-[#0b0e14] p-4">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            <span>Failed / Bounced</span>
            <AlertTriangle className="h-4 w-4 text-red-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-red-300">
            {failedTotal.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">
            Retried 5x with exponential backoff
          </div>
        </div>

        <div className="rounded border border-white/[0.08] bg-[#0b0e14] p-4">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            <span>Suppressed</span>
            <ShieldBan className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-violet-300">
            {counts.suppressed.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">
            Blocked before provider handoff
          </div>
        </div>

        <div className="rounded border border-white/[0.08] bg-[#0b0e14] p-4">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            <span>Queued</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-semibold text-amber-300">
            {counts.queued.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">
            Pending worker pickup on send-email
          </div>
        </div>
      </div>

      {/* 7-day volume chart */}
      <section className="rounded border border-white/[0.08] bg-[#0b0e14] p-5">
        <div className="mb-5 flex flex-col gap-3 border-b border-white/[0.06] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-slate-200">
              7-Day Throughput Telemetry (UTC)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {hoveredDay
                ? `${hoveredDay.label} (${hoveredDay.date}): ${hoveredDay.total} total · ${hoveredDay.sent} sent · ${hoveredDay.failed} failed · ${hoveredDay.suppressed} suppressed`
                : "Hover any day column to inspect status breakdown."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-emerald-400" />
              Sent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-red-400" />
              Failed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-violet-400" />
              Suppressed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-xs bg-amber-400" />
              Queued
            </span>
          </div>
        </div>

        <div className="grid h-56 grid-cols-7 items-end gap-3 pt-4">
          {series.length === 0 ? (
            <div className="col-span-7 flex h-full items-center justify-center font-mono text-xs text-slate-500">
              Loading 7-day telemetry...
            </div>
          ) : (
            series.map((day, idx) => {
              const totalPct = Math.max(
                day.total > 0 ? 8 : 2,
                Math.round((day.total / maxDayTotal) * 100),
              );
              const sentPct = day.total > 0 ? (day.sent / day.total) * 100 : 0;
              const failedPct =
                day.total > 0 ? (day.failed / day.total) * 100 : 0;
              const supPct =
                day.total > 0 ? (day.suppressed / day.total) * 100 : 0;
              const queuedPct =
                day.total > 0 ? (day.queued / day.total) * 100 : 0;

              return (
                <div
                  key={day.date}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="group flex h-full flex-col items-center justify-end gap-2"
                >
                  <span className="font-mono text-[11px] text-slate-400 group-hover:text-white">
                    {day.total}
                  </span>
                  <div className="relative flex h-40 w-full max-w-[52px] items-end rounded border border-white/[0.06] bg-[#06070a] p-1 transition group-hover:border-emerald-400/40">
                    <div
                      style={{ height: `${totalPct}%` }}
                      className="flex w-full flex-col-reverse overflow-hidden rounded-xs transition-all duration-500"
                    >
                      {day.total === 0 ? (
                        <div className="h-full w-full bg-white/[0.04]" />
                      ) : (
                        <>
                          {sentPct > 0 && (
                            <div
                              style={{ height: `${sentPct}%` }}
                              className="w-full bg-emerald-400/85"
                            />
                          )}
                          {queuedPct > 0 && (
                            <div
                              style={{ height: `${queuedPct}%` }}
                              className="w-full bg-amber-400/85"
                            />
                          )}
                          {supPct > 0 && (
                            <div
                              style={{ height: `${supPct}%` }}
                              className="w-full bg-violet-400/85"
                            />
                          )}
                          {failedPct > 0 && (
                            <div
                              style={{ height: `${failedPct}%` }}
                              className="w-full bg-red-400/85"
                            />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] tracking-wider text-slate-500 group-hover:text-slate-200">
                    {day.label}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Infrastructure summary */}
      <div className="grid gap-3 md:grid-cols-3">
        <Link
          href="/domains"
          className="group rounded border border-white/[0.08] bg-[#0b0e14] p-4 transition hover:border-emerald-400/35"
        >
          <div className="flex items-center justify-between font-mono text-xs text-slate-300">
            <span className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-emerald-400" />
              Sending Domains
            </span>
            <span className="font-mono text-lg font-semibold text-white">
              {data?.resources.domains ?? 0}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 group-hover:text-slate-400">
            Configure domains & inspect DKIM / SPF / DMARC records.
          </p>
        </Link>

        <Link
          href="/api-keys"
          className="group rounded border border-white/[0.08] bg-[#0b0e14] p-4 transition hover:border-emerald-400/35"
        >
          <div className="flex items-center justify-between font-mono text-xs text-slate-300">
            <span className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-emerald-400" />
              Active API Keys
            </span>
            <span className="font-mono text-lg font-semibold text-white">
              {data?.resources.apiKeys ?? 0}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 group-hover:text-slate-400">
            Mint scoped sending or full-access re_ tokens.
          </p>
        </Link>

        <Link
          href="/suppressions"
          className="group rounded border border-white/[0.08] bg-[#0b0e14] p-4 transition hover:border-emerald-400/35"
        >
          <div className="flex items-center justify-between font-mono text-xs text-slate-300">
            <span className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-emerald-400" />
              Suppression List
            </span>
            <span className="font-mono text-lg font-semibold text-white">
              {data?.resources.suppressions ?? 0}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 group-hover:text-slate-400">
            Manage bounced or manually blocked recipient addresses.
          </p>
        </Link>
      </div>
    </div>
  );
}
