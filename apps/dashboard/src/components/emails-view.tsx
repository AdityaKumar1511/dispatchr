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
      return <CheckCircle2 className="h-4 w-4 text-[#4ade80]" />;
    case "delivered":
      return <CheckCircle2 className="h-4 w-4 text-[#5cc2e6]" />;
    case "failed":
    case "bounced":
    case "complained":
      return <AlertCircle className="h-4 w-4 text-[#f85e34]" />;
    case "suppressed":
      return <ShieldBan className="h-4 w-4 text-[#eee3d1]" />;
    default:
      return <Clock className="h-4 w-4 text-[#f8a351]" />;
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
      <div className="flex flex-col gap-3 border-b border-[rgba(238,227,209,0.16)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f85e34]">
            02 // DISPATCH STREAM
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-4xl font-bold uppercase tracking-[-0.02em] text-[#eee3d1] sm:text-5xl">
              Live{" "}
              <em className="font-serif font-normal italic lowercase text-[#f8a351]">
                emails
              </em>
            </h1>
            <LivePulseDot label={polling ? "LIVE · 3S POLL" : "PAUSED"} />
            {lastSyncedAt && (
              <span className="font-mono text-[10px] text-[rgba(238,227,209,0.48)]">
                SYNCED {new Date(lastSyncedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPolling((p) => !p)}
            className="inline-flex h-10 items-center gap-1.5 border border-[rgba(238,227,209,0.18)] bg-[#0c0c0e] px-3.5 font-mono text-[10px] font-bold tracking-[0.12em] text-[#eee3d1]/80 transition hover:border-[#f8a351] hover:text-[#eee3d1]"
          >
            {polling ? (
              <>
                <Pause className="h-3.5 w-3.5 text-[#f8a351]" />
                PAUSE
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-[#4ade80]" />
                RESUME
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => fetchEmails()}
            className="inline-flex h-10 items-center gap-1.5 border border-[rgba(238,227,209,0.18)] bg-[#0c0c0e] px-3.5 font-mono text-[10px] font-bold tracking-[0.12em] text-[#eee3d1]/80 transition hover:border-[#f8a351] hover:text-[#eee3d1]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            SYNC
          </button>

          <button
            type="button"
            onClick={handleSendTestEmail}
            disabled={sendingTest}
            className="rect-btn"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{sendingTest ? "DISPATCHING..." : "SEND TEST EMAIL"}</span>
          </button>
        </div>
      </div>

      {testBanner && (
        <div
          className={`flex items-center justify-between border px-4 py-2.5 font-mono text-[11px] ${
            testBanner.kind === "ok"
              ? "border-[#4ade80]/40 bg-[#4ade80]/10 text-[#4ade80]"
              : "border-[#ce1f1a]/60 bg-[#ce1f1a]/15 text-[#ff9b93]"
          }`}
        >
          <span>{testBanner.text}</span>
          <button
            type="button"
            onClick={() => setTestBanner(null)}
            className="opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Filter bar */}
      <div className="mv-plate grid gap-2.5 p-3 md:grid-cols-2 xl:grid-cols-5">
        <div className="relative xl:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[rgba(238,227,209,0.45)]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search subject, from, recipient..."
            className="mv-input w-full py-2 pl-8 pr-3 font-mono text-xs"
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
          className="mv-input px-3 py-2 font-mono text-xs"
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
          className="mv-input px-3 py-2 font-mono text-xs"
        />

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
            className="mv-input w-full px-2 py-2 font-mono text-[11px]"
          />
          <span className="font-mono text-xs text-[rgba(238,227,209,0.35)]">
            -
          </span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
            className="mv-input w-full px-2 py-2 font-mono text-[11px]"
          />
        </div>
      </div>

      {/* Table + Inspector layout */}
      <div className="grid gap-5 xl:grid-cols-12">
        <div
          className={`mv-plate overflow-hidden ${
            selectedId ? "xl:col-span-7" : "xl:col-span-12"
          }`}
        >
          <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.14)] bg-[#070709] px-4 py-2.5 font-mono text-[10px] font-bold tracking-[0.14em] text-[rgba(238,227,209,0.58)]">
            <span>{total} MATCHING LOGS</span>
            <span className="text-[#f8a351]">CLICK ROW TO INSPECT</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[rgba(238,227,209,0.14)] bg-[#020202] font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.52)]">
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">To</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">From</th>
                  <th className="px-4 py-3 text-right">Age</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(238,227,209,0.08)]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-12 text-center font-mono text-xs text-[rgba(238,227,209,0.48)]"
                    >
                      STREAMING DISPATCH LOGS...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-12 text-center font-mono text-xs text-[rgba(238,227,209,0.48)]"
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
                            ? "bg-[#f85e34]/[0.11] shadow-[inset_2px_0_0_#f85e34]"
                            : "hover:bg-[rgba(238,227,209,0.04)]"
                        }`}
                      >
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusPill status={row.status} />
                        </td>
                        <td className="max-w-[180px] truncate px-4 py-3 font-mono text-[#eee3d1]">
                          {row.to.join(", ")}
                        </td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-[#eee3d1]/90">
                          {row.subject}
                        </td>
                        <td className="max-w-[170px] truncate px-4 py-3 font-mono text-[11px] text-[rgba(238,227,209,0.58)]">
                          {row.from}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[10.5px] text-[rgba(238,227,209,0.5)]">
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
          <aside className="mv-plate-elevated xl:col-span-5 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.16)] bg-[#020202] px-4 py-3">
              <div className="min-w-0">
                <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#f85e34]">
                  DISPATCH INSPECTOR
                </div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-[rgba(238,227,209,0.7)]">
                  {selectedId}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="border border-[rgba(238,227,209,0.18)] p-1 text-[rgba(238,227,209,0.7)] hover:border-[#f85e34] hover:text-[#eee3d1]"
                aria-label="Close inspector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading && !detail ? (
              <div className="p-6 font-mono text-xs text-[rgba(238,227,209,0.5)]">
                LOADING DISPATCH PAYLOAD...
              </div>
            ) : detail ? (
              <div className="max-h-[calc(100vh-14rem)] space-y-5 overflow-y-auto p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusPill status={detail.status} />
                  <span className="font-mono text-[10px] text-[rgba(238,227,209,0.52)]">
                    {new Date(detail.createdAt).toLocaleString()}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-medium text-[#eee3d1]">
                    {detail.subject}
                  </h3>
                  <div className="mt-2.5 space-y-1 font-mono text-[11px] text-[rgba(238,227,209,0.68)]">
                    <div>
                      <span className="text-[rgba(238,227,209,0.4)]">FROM: </span>
                      <span className="text-[#eee3d1]">{detail.from}</span>
                    </div>
                    <div>
                      <span className="text-[rgba(238,227,209,0.4)]">TO:   </span>
                      <span className="text-[#eee3d1]">
                        {detail.to.join(", ")}
                      </span>
                    </div>
                    {detail.cc && detail.cc.length > 0 && (
                      <div>
                        <span className="text-[rgba(238,227,209,0.4)]">CC:   </span>
                        <span>{detail.cc.join(", ")}</span>
                      </div>
                    )}
                    {detail.providerId && (
                      <div className="truncate">
                        <span className="text-[rgba(238,227,209,0.4)]">
                          MSG-ID:{" "}
                        </span>
                        <span className="text-[#4ade80]">
                          {detail.providerId}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {detail.lastError && (
                  <div className="border border-[#ce1f1a]/60 bg-[#ce1f1a]/14 p-3">
                    <div className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#ff867c]">
                      LAST_ERROR
                    </div>
                    <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-[#ffb4ad]">
                      {detail.lastError}
                    </pre>
                  </div>
                )}

                {/* Status timeline */}
                <div>
                  <div className="mb-2.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#f8a351]">
                    Status Timeline
                  </div>
                  <ol className="space-y-3 border-l border-[rgba(238,227,209,0.2)] pl-3.5">
                    {detail.events.map((ev) => (
                      <li key={ev.id} className="relative">
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 shrink-0">
                            {getTimelineIcon(ev.type)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#eee3d1]">
                                {ev.type}
                              </span>
                              <span className="font-mono text-[10px] text-[rgba(238,227,209,0.48)]">
                                {new Date(ev.createdAt).toLocaleTimeString()}
                              </span>
                            </div>
                            {ev.recipient && (
                              <div className="font-mono text-[10.5px] text-[rgba(238,227,209,0.62)]">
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
                    <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#f8a351]">
                      Body Preview (Sandboxed)
                    </span>
                    <div className="inline-flex border border-[rgba(238,227,209,0.18)] bg-[#020202] p-0.5 font-mono text-[9.5px] font-bold">
                      <button
                        type="button"
                        onClick={() => setPreviewMode("html")}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                          previewMode === "html"
                            ? "bg-[#f85e34] text-[#020202]"
                            : "text-[rgba(238,227,209,0.62)]"
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        HTML
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode("text")}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                          previewMode === "text"
                            ? "bg-[#f85e34] text-[#020202]"
                            : "text-[rgba(238,227,209,0.62)]"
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
                      className="h-64 w-full border border-[rgba(238,227,209,0.18)] bg-[#020202]"
                    />
                  ) : (
                    <pre className="max-h-64 overflow-auto whitespace-pre-wrap border border-[rgba(238,227,209,0.18)] bg-[#020202] p-3 font-mono text-xs text-[rgba(238,227,209,0.8)]">
                      {detail.text || detail.html || "(empty body)"}
                    </pre>
                  )}
                </div>

                {/* Raw Headers */}
                <div>
                  <div className="mb-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#f8a351]">
                    Raw Headers & Metadata
                  </div>
                  <pre className="max-h-48 overflow-auto border border-[rgba(238,227,209,0.18)] bg-[#020202] p-3 font-mono text-[11px] text-[rgba(238,227,209,0.78)]">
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
