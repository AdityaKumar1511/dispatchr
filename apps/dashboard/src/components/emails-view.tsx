"use client";

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Code2,
  Eye,
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
  ShieldBan,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LivePulseDot, StatusPill } from "./status-pill";

interface EmailRow {
  id: string;
  from: string;
  to: string[];
  cc: string[] | null;
  bcc: string[] | null;
  replyTo: string | null;
  subject: string;
  status: string;
  providerId: string | null;
  lastError: string | null;
  scheduledAt: string | null;
  createdAt: string;
}

interface EmailEventItem {
  id: string;
  type: string;
  recipient: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface EmailDetail extends EmailRow {
  html: string | null;
  text: string | null;
  headers: Record<string, string> | null;
  tags: Array<{ name: string; value: string }> | null;
  attachments?: Array<{ filename: string; contentType: string }>;
  events: EmailEventItem[];
}

const STATUS_OPTIONS = [
  "all",
  "queued",
  "sent",
  "delivered",
  "failed",
  "suppressed",
  "bounced",
  "complained",
] as const;

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000),
  );
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getTimelineIcon(type: string) {
  switch (type) {
    case "sent":
    case "delivered":
      return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
    case "failed":
    case "bounced":
    case "complained":
      return <AlertCircle className="h-4 w-4 text-red-400" />;
    case "suppressed":
      return <ShieldBan className="h-4 w-4 text-violet-400" />;
    default:
      return <Clock className="h-4 w-4 text-amber-400" />;
  }
}

export function EmailsView({ defaultRecipient }: { defaultRecipient: string }) {
  const [rows, setRows] = useState<EmailRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [polling, setPolling] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [recipient, setRecipient] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<EmailDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [previewMode, setPreviewMode] = useState<"html" | "text">("html");

  const [sendingTest, setSendingTest] = useState(false);
  const [testBanner, setTestBanner] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const [newRowIds, setNewRowIds] = useState<Set<string>>(new Set());

  const fetchEmails = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status !== "all") params.set("status", status);
    if (recipient.trim()) params.set("recipient", recipient.trim());
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    params.set("limit", "50");

    const res = await fetch(`/api/dashboard/emails?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      data: EmailRow[];
      total: number;
      serverTime: string;
    };

    const incoming = json.data;
    if (initializedRef.current) {
      const fresh = new Set<string>();
      for (const row of incoming) {
        if (!seenIdsRef.current.has(row.id)) {
          fresh.add(row.id);
        }
      }
      if (fresh.size > 0) {
        setNewRowIds(fresh);
      }
    } else {
      initializedRef.current = true;
    }

    for (const row of incoming) {
      seenIdsRef.current.add(row.id);
    }

    setRows(incoming);
    setTotal(json.total);
    setLastSyncedAt(json.serverTime);
    setLoading(false);
  }, [q, status, recipient, dateFrom, dateTo]);

  const fetchDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/dashboard/emails/${id}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as EmailDetail;
        setDetail(json);
      }
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmails().catch(() => setLoading(false));
  }, [fetchEmails]);

  useEffect(() => {
    if (!polling) return;
    const timer = setInterval(() => {
      fetchEmails().catch(() => undefined);
      if (selectedId) {
        fetch(`/api/dashboard/emails/${selectedId}`, { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((json: EmailDetail | null) => {
            if (json) setDetail(json);
          })
          .catch(() => undefined);
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [polling, fetchEmails, selectedId]);

  useEffect(() => {
    if (selectedId) {
      fetchDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, fetchDetail]);

  async function handleSendTestEmail() {
    setSendingTest(true);
    setTestBanner(null);
    try {
      const res = await fetch("/api/dashboard/emails/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: defaultRecipient }),
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        setTestBanner({
          kind: "err",
          text: json.error || `Failed with HTTP ${res.status}`,
        });
        return;
      }

      setTestBanner({
        kind: "ok",
        text: `Dispatched test email ${json.id ?? ""} via POST /emails`,
      });
      await fetchEmails();
      if (json.id) {
        setSelectedId(json.id);
      }
    } catch (err) {
      setTestBanner({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to send test email.",
      });
    } finally {
      setSendingTest(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-400">
            02 // DISPATCH STREAM
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Emails
            </h1>
            <LivePulseDot label={polling ? "LIVE · 3S POLL" : "PAUSED"} />
            {lastSyncedAt && (
              <span className="font-mono text-[11px] text-slate-500">
                synced {new Date(lastSyncedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPolling((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded border border-white/[0.1] bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-300 transition hover:border-white/[0.2] hover:text-white"
          >
            {polling ? (
              <>
                <Pause className="h-3.5 w-3.5 text-amber-400" />
                PAUSE
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-emerald-400" />
                RESUME
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => fetchEmails()}
            className="inline-flex items-center gap-1.5 rounded border border-white/[0.1] bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-300 transition hover:border-white/[0.2] hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            SYNC
          </button>

          <button
            type="button"
            onClick={handleSendTestEmail}
            disabled={sendingTest}
            className="inline-flex items-center gap-2 rounded border border-emerald-400/45 bg-emerald-500/15 px-3.5 py-2 font-mono text-xs font-medium tracking-wider text-emerald-200 shadow-[0_0_20px_rgba(52,211,153,0.16)] transition hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {sendingTest ? "DISPATCHING..." : "SEND TEST EMAIL"}
          </button>
        </div>
      </div>

      {testBanner && (
        <div
          className={`flex items-center justify-between rounded border px-3.5 py-2.5 font-mono text-xs ${
            testBanner.kind === "ok"
              ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
              : "border-red-400/35 bg-red-500/10 text-red-200"
          }`}
        >
          <span>{testBanner.text}</span>
          <button
            type="button"
            onClick={() => setTestBanner(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Filter bar */}
      <div className="grid gap-2.5 rounded border border-white/[0.08] bg-[#0b0e14] p-3 md:grid-cols-2 xl:grid-cols-5">
        <div className="relative xl:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search subject, from, recipient..."
            className="w-full rounded border border-white/[0.09] bg-[#06070a] py-1.5 pl-8 pr-3 font-mono text-xs text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
          className="rounded border border-white/[0.09] bg-[#06070a] px-3 py-1.5 font-mono text-xs text-slate-200 focus:border-emerald-400/50 focus:outline-none"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              STATUS: {opt.toUpperCase()}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
          placeholder="Filter recipient..."
          className="rounded border border-white/[0.09] bg-[#06070a] px-3 py-1.5 font-mono text-xs text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
        />

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
            className="w-full rounded border border-white/[0.09] bg-[#06070a] px-2 py-1.5 font-mono text-[11px] text-slate-300 focus:border-emerald-400/50 focus:outline-none"
          />
          <span className="font-mono text-xs text-slate-600">-</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
            className="w-full rounded border border-white/[0.09] bg-[#06070a] px-2 py-1.5 font-mono text-[11px] text-slate-300 focus:border-emerald-400/50 focus:outline-none"
          />
        </div>
      </div>

      {/* Table + Inspector layout */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div
          className={`overflow-hidden rounded border border-white/[0.08] bg-[#0b0e14] ${
            selectedId ? "xl:col-span-7" : "xl:col-span-12"
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5 font-mono text-[11px] text-slate-400">
            <span>{total} MATCHING LOGS</span>
            <span>CLICK ROW TO INSPECT</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.07] bg-[#080a0f] font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">To</th>
                  <th className="px-4 py-2.5">Subject</th>
                  <th className="px-4 py-2.5">From</th>
                  <th className="px-4 py-2.5 text-right">Age</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-12 text-center font-mono text-xs text-slate-500"
                    >
                      STREAMING DISPATCH LOGS...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-12 text-center font-mono text-xs text-slate-500"
                    >
                      No dispatches found. Click &quot;SEND TEST EMAIL&quot; to
                      watch the pipeline live.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const isSelected = row.id === selectedId;
                    const isNew = newRowIds.has(row.id);

                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedId(row.id)}
                        className={`cursor-pointer transition-colors ${
                          isNew ? "animate-row-slide-in" : ""
                        } ${
                          isSelected
                            ? "bg-emerald-500/[0.08]"
                            : "hover:bg-white/[0.03]"
                        }`}
                      >
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusPill status={row.status} />
                        </td>
                        <td className="max-w-[180px] truncate px-4 py-3 font-mono text-slate-200">
                          {row.to.join(", ")}
                        </td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-slate-200">
                          {row.subject}
                        </td>
                        <td className="max-w-[170px] truncate px-4 py-3 font-mono text-[11px] text-slate-400">
                          {row.from}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[11px] text-slate-500">
                          {formatRelativeTime(row.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Inspector */}
        {selectedId && (
          <aside className="xl:col-span-5 rounded border border-white/[0.1] bg-[#0b0e14] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#080a0f] px-4 py-3">
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-400">
                  DISPATCH INSPECTOR
                </div>
                <div className="truncate font-mono text-xs text-slate-300">
                  {selectedId}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded border border-white/[0.08] p-1 text-slate-400 hover:text-white"
                aria-label="Close inspector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading && !detail ? (
              <div className="p-6 font-mono text-xs text-slate-500">
                Loading dispatch payload...
              </div>
            ) : detail ? (
              <div className="space-y-5 overflow-y-auto p-4 max-h-[calc(100vh-14rem)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusPill status={detail.status} />
                  <span className="font-mono text-[11px] text-slate-500">
                    {new Date(detail.createdAt).toLocaleString()}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-medium text-white">
                    {detail.subject}
                  </h3>
                  <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-400">
                    <div>
                      <span className="text-slate-600">FROM: </span>
                      <span className="text-slate-200">{detail.from}</span>
                    </div>
                    <div>
                      <span className="text-slate-600">TO:   </span>
                      <span className="text-slate-200">
                        {detail.to.join(", ")}
                      </span>
                    </div>
                    {detail.cc && detail.cc.length > 0 && (
                      <div>
                        <span className="text-slate-600">CC:   </span>
                        <span>{detail.cc.join(", ")}</span>
                      </div>
                    )}
                    {detail.providerId && (
                      <div className="truncate">
                        <span className="text-slate-600">MSG-ID: </span>
                        <span className="text-emerald-300/90">
                          {detail.providerId}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {detail.lastError && (
                  <div className="rounded border border-red-400/35 bg-red-500/10 p-3">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-red-300">
                      LAST_ERROR
                    </div>
                    <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-red-200">
                      {detail.lastError}
                    </pre>
                  </div>
                )}

                {/* Status timeline */}
                <div>
                  <div className="mb-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                    Status Timeline
                  </div>
                  <ol className="space-y-2.5 border-l border-white/[0.1] pl-3.5">
                    {detail.events.map((ev) => (
                      <li key={ev.id} className="relative">
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 shrink-0">
                            {getTimelineIcon(ev.type)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-medium uppercase text-slate-200">
                                {ev.type}
                              </span>
                              <span className="font-mono text-[10px] text-slate-500">
                                {new Date(ev.createdAt).toLocaleTimeString()}
                              </span>
                            </div>
                            {ev.recipient && (
                              <div className="font-mono text-[11px] text-slate-400">
                                {ev.recipient}
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Sandboxed HTML / Text preview */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                      Body Preview (Sandboxed)
                    </span>
                    <div className="inline-flex rounded border border-white/[0.08] bg-[#06070a] p-0.5 font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={() => setPreviewMode("html")}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 ${
                          previewMode === "html"
                            ? "bg-emerald-500/15 text-emerald-200"
                            : "text-slate-400"
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        HTML
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode("text")}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 ${
                          previewMode === "text"
                            ? "bg-emerald-500/15 text-emerald-200"
                            : "text-slate-400"
                        }`}
                      >
                        <Code2 className="h-3 w-3" />
                        TEXT
                      </button>
                    </div>
                  </div>

                  {previewMode === "html" && detail.html ? (
                    <iframe
                      title={`Preview of ${detail.subject}`}
                      sandbox=""
                      srcDoc={detail.html}
                      className="h-64 w-full rounded border border-white/[0.08] bg-[#06070a]"
                    />
                  ) : (
                    <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded border border-white/[0.08] bg-[#06070a] p-3 font-mono text-xs text-slate-300">
                      {detail.text || detail.html || "(empty body)"}
                    </pre>
                  )}
                </div>

                {/* Raw Headers */}
                <div>
                  <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                    Raw Headers & Metadata
                  </div>
                  <pre className="max-h-48 overflow-auto rounded border border-white/[0.08] bg-[#06070a] p-3 font-mono text-[11px] text-slate-300">
                    {JSON.stringify(
                      {
                        from: detail.from,
                        to: detail.to,
                        cc: detail.cc,
                        bcc: detail.bcc,
                        reply_to: detail.replyTo,
                        headers: detail.headers ?? {},
                        tags: detail.tags ?? [],
                        attachments: detail.attachments ?? [],
                      },
                      null,
                      2,
                    )}
                  </pre>
                </div>
              </div>
            ) : null}
          </aside>
        )}
      </div>
    </div>
  );
}
