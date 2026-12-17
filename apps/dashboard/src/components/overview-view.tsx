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
import { ArrowUpRight } from "./arrow-icon";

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
      <div className="border border-[#ce1f1a]/60 bg-[#ce1f1a]/15 p-4 font-mono text-xs text-[#ff9b93]">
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
      <div className="flex flex-col gap-3 border-b border-[rgba(238,227,209,0.16)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f85e34]">
            01 // SYSTEM TELEMETRY
          </div>
          <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-[-0.02em] text-[#eee3d1] sm:text-5xl">
            Dispatch{" "}
            <em className="font-serif font-normal italic lowercase text-[#f8a351]">
              overview
            </em>
          </h1>
        </div>
        <Link href="/emails" className="rect-btn self-start">
          <span>OPEN LIVE STREAM</span>
          <ArrowUpRight size={13} />
        </Link>
      </div>

      {/* Primary KPI plates */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="mv-plate p-5 transition-colors hover:border-[#4ade80]/45">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            <span>Sent / Delivered</span>
            <CheckCircle2 className="h-4 w-4 text-[#4ade80]" />
          </div>
          <div className="mt-3 font-display text-4xl font-bold tracking-tight text-[#4ade80]">
            {sentTotal.toLocaleString()}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[rgba(238,227,209,0.52)]">
            {counts.total > 0
              ? `${Math.round((sentTotal / counts.total) * 100)}% OF ${counts.total} DISPATCHES`
              : "AWAITING FIRST DISPATCH"}
          </div>
        </div>

        <div className="mv-plate p-5 transition-colors hover:border-[#ce1f1a]/60">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            <span>Failed / Bounced</span>
            <AlertTriangle className="h-4 w-4 text-[#f85e34]" />
          </div>
          <div className="mt-3 font-display text-4xl font-bold tracking-tight text-[#f85e34]">
            {failedTotal.toLocaleString()}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[rgba(238,227,209,0.52)]">
            RETRIED 5X WITH EXPONENTIAL BACKOFF
          </div>
        </div>

        <div className="mv-plate p-5 transition-colors hover:border-[#eee3d1]/40">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            <span>Suppressed</span>
            <ShieldBan className="h-4 w-4 text-[#eee3d1]" />
          </div>
          <div className="mt-3 font-display text-4xl font-bold tracking-tight text-[#eee3d1]">
            {counts.suppressed.toLocaleString()}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[rgba(238,227,209,0.52)]">
            BLOCKED BEFORE PROVIDER HANDOFF
          </div>
        </div>

        <div className="mv-plate p-5 transition-colors hover:border-[#f8a351]/50">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            <span>Queued</span>
            <Clock className="h-4 w-4 text-[#f8a351]" />
          </div>
          <div className="mt-3 font-display text-4xl font-bold tracking-tight text-[#f8a351]">
            {counts.queued.toLocaleString()}
          </div>
          <div className="mt-1.5 font-mono text-[10px] text-[rgba(238,227,209,0.52)]">
            PENDING WORKER PICKUP ON SEND-EMAIL
          </div>
        </div>
      </div>

      {/* 7-day volume chart */}
      <section className="mv-plate p-5">
        <div className="mb-5 flex flex-col gap-3 border-b border-[rgba(238,227,209,0.14)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#eee3d1]">
              7-Day Throughput Telemetry (UTC)
            </h2>
            <p className="mt-1 text-xs text-[rgba(238,227,209,0.6)]">
              {hoveredDay
                ? `${hoveredDay.label} (${hoveredDay.date}) — ${hoveredDay.total} total · ${hoveredDay.sent} sent · ${hoveredDay.failed} failed · ${hoveredDay.suppressed} suppressed`
                : "Hover any column to inspect the daily dispatch breakdown."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[rgba(238,227,209,0.72)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#4ade80]" />
              Sent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#f85e34]" />
              Failed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#eee3d1]" />
              Suppressed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-[#f8a351]" />
              Queued
            </span>
          </div>
        </div>

        <div className="grid h-56 grid-cols-7 items-end gap-3 pt-4">
          {series.length === 0 ? (
            <div className="col-span-7 flex h-full items-center justify-center font-mono text-xs text-[rgba(238,227,209,0.45)]">
              LOADING 7-DAY TELEMETRY...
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
                  <span className="font-mono text-[10.5px] font-bold text-[rgba(238,227,209,0.58)] group-hover:text-[#eee3d1]">
                    {day.total}
                  </span>
                  <div className="relative flex h-40 w-full max-w-[54px] items-end border border-[rgba(238,227,209,0.14)] bg-[#020202] p-1 transition group-hover:border-[#f85e34]">
                    <div
                      style={{ height: `${totalPct}%` }}
                      className="flex w-full flex-col-reverse overflow-hidden transition-all duration-500"
                    >
                      {day.total === 0 ? (
                        <div className="h-full w-full bg-[rgba(238,227,209,0.06)]" />
                      ) : (
                        <>
                          {sentPct > 0 && (
                            <div
                              style={{ height: `${sentPct}%` }}
                              className="w-full bg-[#4ade80]"
                            />
                          )}
                          {queuedPct > 0 && (
                            <div
                              style={{ height: `${queuedPct}%` }}
                              className="w-full bg-[#f8a351]"
                            />
                          )}
                          {supPct > 0 && (
                            <div
                              style={{ height: `${supPct}%` }}
                              className="w-full bg-[#eee3d1]"
                            />
                          )}
                          {failedPct > 0 && (
                            <div
                              style={{ height: `${failedPct}%` }}
                              className="w-full bg-[#f85e34]"
                            />
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[rgba(238,227,209,0.52)] group-hover:text-[#f8a351]">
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
          className="mv-plate group p-5 transition hover:border-[#f85e34]"
        >
          <div className="flex items-center justify-between font-mono text-xs text-[#eee3d1]">
            <span className="flex items-center gap-2 uppercase tracking-[0.12em]">
              <Globe className="h-4 w-4 text-[#f85e34]" />
              Sending Domains
            </span>
            <span className="font-display text-2xl font-bold text-[#eee3d1]">
              {data?.resources.domains ?? 0}
            </span>
          </div>
          <p className="mt-2 text-xs text-[rgba(238,227,209,0.58)] group-hover:text-[rgba(238,227,209,0.82)]">
            Register domains and inspect DKIM / SPF / DMARC cards.
          </p>
        </Link>

        <Link
          href="/api-keys"
          className="mv-plate group p-5 transition hover:border-[#f85e34]"
        >
          <div className="flex items-center justify-between font-mono text-xs text-[#eee3d1]">
            <span className="flex items-center gap-2 uppercase tracking-[0.12em]">
              <KeyRound className="h-4 w-4 text-[#f85e34]" />
              Active API Keys
            </span>
            <span className="font-display text-2xl font-bold text-[#eee3d1]">
              {data?.resources.apiKeys ?? 0}
            </span>
          </div>
          <p className="mt-2 text-xs text-[rgba(238,227,209,0.58)] group-hover:text-[rgba(238,227,209,0.82)]">
            Mint scoped sending or full-access re_ tokens.
          </p>
        </Link>

        <Link
          href="/suppressions"
          className="mv-plate group p-5 transition hover:border-[#f85e34]"
        >
          <div className="flex items-center justify-between font-mono text-xs text-[#eee3d1]">
            <span className="flex items-center gap-2 uppercase tracking-[0.12em]">
              <Mail className="h-4 w-4 text-[#f85e34]" />
              Suppression List
            </span>
            <span className="font-display text-2xl font-bold text-[#eee3d1]">
              {data?.resources.suppressions ?? 0}
            </span>
          </div>
          <p className="mt-2 text-xs text-[rgba(238,227,209,0.58)] group-hover:text-[rgba(238,227,209,0.82)]">
            Manage bounced or manually blocked recipient addresses.
          </p>
        </Link>
      </div>
    </div>
  );
}
