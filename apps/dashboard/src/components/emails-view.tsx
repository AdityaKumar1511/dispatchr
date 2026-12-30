"use client";

import {
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LiveDot, StatusPill } from "./status-pill";
import { RelativeTime } from "./relative-time";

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

const STATUS_OPTIONS = [
  "all",
  "queued",
  "sent",
  "delivered",
  "failed",
  "uncertain",
  "suppressed",
  "canceled",
  "bounced",
  "complained",
] as const;

export function EmailsView({ defaultRecipient }: { defaultRecipient: string }) {
  const router = useRouter();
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

  const [sendingTest, setSendingTest] = useState(false);
  const [testBanner, setTestBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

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

  useEffect(() => {
    fetchEmails().catch(() => setLoading(false));
  }, [fetchEmails]);

  useEffect(() => {
    if (!polling) return;
    const timer = setInterval(() => {
      fetchEmails().catch(() => undefined);
    }, 3000);
    return () => clearInterval(timer);
  }, [polling, fetchEmails]);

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
        text: `Test email sent${json.id ? ` (${json.id})` : ""}.`,
      });
      await fetchEmails();
      if (json.id) {
        router.push(`/dashboard/emails/${json.id}`);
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
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--text)]">Emails</h1>
            <LiveDot label={polling ? "Live" : "Paused"} />
          </div>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            View and inspect messages sent through this workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPolling((p) => !p)}
            className="ui-btn-secondary"
            aria-label={polling ? "Pause live updates" : "Resume live updates"}
            title={polling ? "Pause live updates" : "Resume live updates"}
          >
            {polling ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {polling ? "Pause" : "Resume"}
          </button>
          <button
            type="button"
            onClick={() => fetchEmails()}
            className="ui-btn-secondary"
            title="Refresh"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleSendTestEmail}
            disabled={sendingTest}
            className="ui-btn-primary"
          >
            <Send className="h-3.5 w-3.5" />
            {sendingTest ? "Sending..." : "Send test email"}
          </button>
        </div>
      </div>

      {testBanner && (
        <div
          className={`flex items-center justify-between rounded-md border px-3 py-2 text-[13px] ${
            testBanner.kind === "ok"
              ? "border-[rgba(47,122,89,0.26)] bg-[rgba(47,122,89,0.12)] text-[#225c42]"
              : "border-[rgba(176,58,58,0.28)] bg-[rgba(176,58,58,0.08)] text-[#8e2828]"
          }`}
        >
          <span>{testBanner.text}</span>
          <button
            type="button"
            onClick={() => setTestBanner(null)}
            className="ml-3 text-[12px] underline decoration-transparent hover:decoration-current"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="surface-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[var(--border)] p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search subject, sender, or recipient..."
              className="ui-input pl-9"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:items-center">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter by status"
              className="ui-input lg:w-[150px]"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === "all" ? "All statuses" : opt.charAt(0).toUpperCase() + opt.slice(1)}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="Recipient"
              className="ui-input lg:w-[180px]"
            />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="ui-input lg:w-[150px]"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="ui-input lg:w-[150px]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3 text-[13px] text-[var(--text-muted)]">
          <span>{total} {total === 1 ? "email" : "emails"}</span>
          {lastSyncedAt ? (
            <span className="font-mono text-[11px]">
              Synced {new Date(lastSyncedAt).toLocaleTimeString()}
            </span>
          ) : <span />}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                <th className="px-4 py-2.5 font-medium">To</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Subject</th>
                <th className="px-4 py-2.5 font-medium">ID</th>
                <th className="px-4 py-2.5 font-medium text-right">Sent</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center text-[13px] text-[var(--text-muted)]">
                    Loading emails...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center">
                    <div className="mx-auto max-w-sm">
                      <p className="text-[13px] text-[var(--text-muted)]">No emails found.</p>
                      <button
                        type="button"
                        onClick={handleSendTestEmail}
                        disabled={sendingTest}
                        className="ui-btn-primary mt-4"
                      >
                        Send test email
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isNew = newRowIds.has(row.id);
                  return (
                    <tr
                      key={row.id}
                      onClick={() => router.push(`/dashboard/emails/${row.id}`)}
                      className={`cursor-pointer border-b border-[var(--border)] last:border-b-0 transition-colors hover:bg-[var(--panel)] ${
                        isNew ? "animate-row-in" : ""
                      }`}
                    >
                      <td className="max-w-[260px] truncate px-4 py-2.5 text-[13px] text-[var(--text)]">
                        {row.to.join(", ")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="max-w-[320px] truncate px-4 py-2.5 text-[13px] text-[var(--text-muted)]">
                        <span className="text-[var(--text)]">{row.subject}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] text-[var(--text-muted)]">
                        {row.id}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <RelativeTime value={row.createdAt} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
