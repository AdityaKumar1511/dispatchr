"use client";

import { ArrowLeft, CheckCircle2, Clock, AlertCircle, AlertTriangle, ShieldBan } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CopyButton } from "./copy-button";
import { StatusPill } from "./status-pill";
import { RelativeTime } from "./relative-time";

interface EmailEventItem {
  id: string;
  type: string;
  recipient: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface EmailDetail {
  id: string;
  from: string;
  to: string[];
  cc: string[] | null;
  bcc: string[] | null;
  replyTo: string | null;
  subject: string;
  status: string;
  providerId: string | null;
  messageId: string | null;
  lastError: string | null;
  scheduledAt: string | null;
  createdAt: string;
  html: string | null;
  text: string | null;
  headers: Record<string, string> | null;
  tags: Array<{ name: string; value: string }> | null;
  attachments?: Array<{ filename: string; contentType: string }>;
  events: EmailEventItem[];
}

function formatFull(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
}

function TimelineIcon({ type }: { type: string }) {
  const cls = "h-3.5 w-3.5";
  switch (type) {
    case "sent":
    case "delivered":
      return <CheckCircle2 className={`${cls} text-[var(--success)]`} />;
    case "failed":
    case "bounced":
    case "complained":
      return <AlertCircle className={`${cls} text-[var(--danger)]`} />;
    case "uncertain":
      return <AlertTriangle className={`${cls} text-[#d97706]`} />;
    case "suppressed":
      return <ShieldBan className={`${cls} text-[var(--text-muted)]`} />;
    default:
      return <Clock className={`${cls} text-[var(--warning)]`} />;
  }
}

function MetaRow({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-[var(--border)] py-3 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-4 sm:py-3.5 last:border-b-0">
      <dt className="text-[13px] text-[var(--text-muted)]">{label}</dt>
      <dd className={`min-w-0 text-[13px] text-[var(--text)] ${mono ? "font-mono text-[12px]" : ""}`}>{value}</dd>
    </div>
  );
}

export function EmailDetailView({ id }: { id: string }) {
  const [detail, setDetail] = useState<EmailDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"html" | "text">("html");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/dashboard/emails/${id}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as EmailDetail;
      setDetail(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load email.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  if (loading) {
    return <div className="py-16 text-center text-[13px] text-[var(--text-muted)]">Loading email...</div>;
  }
  if (error || !detail) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/emails" className="inline-flex items-center gap-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text)]">
          <ArrowLeft className="h-4 w-4" /> Back to emails
        </Link>
        <div className="rounded-[9px] border border-[rgba(176,58,58,0.28)] bg-[rgba(176,58,58,0.08)] px-4 py-3 text-[12.5px] text-[#8e2828]">
          {error || "Email not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link href="/dashboard/emails" className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--text-muted)] transition-colors hover:text-[var(--text)]">
          <ArrowLeft className="h-3.5 w-3.5" />
          Emails
        </Link>

        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-[20px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                {detail.subject}
              </h1>
              <StatusPill status={detail.status} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-muted)]">
              <span className="font-mono text-[12px]">{detail.id}</span>
              <CopyButton value={detail.id} label="Copy email ID" />
              <span className="text-[var(--border-hover)]">·</span>
              <span title={formatFull(detail.createdAt)}>
                <RelativeTime value={detail.createdAt} />
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <section className="surface-card overflow-hidden">
            <div className="border-b border-[var(--border)] px-6 py-4">
              <h2 className="text-[13px] font-medium text-[var(--text)]">Details</h2>
            </div>
            <dl className="px-6 py-2">
              <MetaRow label="From" value={detail.from} mono />
              <MetaRow label="To" value={detail.to.join(", ")} mono />
              {detail.cc && detail.cc.length > 0 ? <MetaRow label="CC" value={detail.cc.join(", ")} mono /> : null}
              {detail.bcc && detail.bcc.length > 0 ? <MetaRow label="BCC" value={detail.bcc.join(", ")} mono /> : null}
              {detail.replyTo ? <MetaRow label="Reply to" value={detail.replyTo} mono /> : null}
              <MetaRow label="Subject" value={detail.subject} />
              <MetaRow label="Created" value={formatFull(detail.createdAt)} />
              {detail.scheduledAt ? <MetaRow label="Scheduled" value={formatFull(detail.scheduledAt)} /> : null}
              {detail.messageId ? (
                <MetaRow
                  label="Message-ID"
                  value={
                    <span className="inline-flex max-w-full items-center gap-1.5">
                      <span className="truncate">{detail.messageId}</span>
                      <CopyButton value={detail.messageId} label="Copy Message-ID" />
                    </span>
                  }
                  mono
                />
              ) : null}
              {detail.providerId ? <MetaRow label="Provider ID" value={detail.providerId} mono /> : null}
            </dl>
          </section>

          {detail.status === "uncertain" ? (
            <section className="rounded-[12px] border border-[rgba(217,119,6,0.35)] bg-[rgba(217,119,6,0.10)] px-4 py-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
                <div className="min-w-0">
                  <h2 className="text-[12.5px] font-semibold text-[#92400e]">
                    Delivery uncertain — check relay logs before resending
                  </h2>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#78350f]">
                    The SMTP connection dropped or timed out after the message body (DATA) started transmitting. Automatic retries were paused to avoid duplicate sends. Search your SMTP relay logs for the pinned Message-ID above to confirm whether the relay accepted this email.
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          {detail.lastError ? (
            <section className="rounded-[12px] border border-[rgba(176,58,58,0.28)] bg-[rgba(176,58,58,0.08)] px-4 py-3">
              <h2 className="text-[12.5px] font-semibold text-[#8e2828]">Last error</h2>
              <pre className="mt-1.5 whitespace-pre-wrap break-words font-mono text-[11.5px] text-[#7a2020]">{detail.lastError}</pre>
            </section>
          ) : null}

          <section className="surface-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
              <h2 className="text-[13px] font-medium text-[var(--text)]">Preview</h2>
              <div className="inline-flex items-center rounded-md border border-[var(--border)] p-0.5">
                <button
                  type="button"
                  onClick={() => setTab("html")}
                  className={`rounded-[4px] px-2.5 py-1 text-[12px] transition-colors ${tab === "html" ? "bg-[var(--panel)] text-[var(--text)]" : "text-[var(--text-muted)] hover:text-[var(--text)]"}`}
                >
                  HTML
                </button>
                <button
                  type="button"
                  onClick={() => setTab("text")}
                  className={`rounded-[4px] px-2.5 py-1 text-[12px] transition-colors ${tab === "text" ? "bg-[var(--panel)] text-[var(--text)]" : "text-[var(--text-muted)] hover:text-[var(--text)]"}`}
                >
                  Text
                </button>
              </div>
            </div>
            <div className="p-6">
              {tab === "html" && detail.html ? (
                <iframe
                  title={`Preview of ${detail.subject}`}
                  sandbox=""
                  srcDoc={detail.html}
                  className="h-[420px] w-full rounded-md border border-[var(--border)] bg-white"
                />
              ) : tab === "html" && !detail.html ? (
                <div className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-6 py-20 text-center text-[13px] text-[var(--text-muted)]">
                  No HTML body.
                </div>
              ) : (
                <pre className="max-h-[420px] overflow-auto rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-4 font-mono text-[12px] leading-relaxed whitespace-pre-wrap text-[var(--text)]">
                  {detail.text || "(empty body)"}
                </pre>
              )}
            </div>
          </section>

          <section className="surface-card overflow-hidden">
            <div className="border-b border-[var(--border)] px-6 py-4">
              <h2 className="text-[13px] font-medium text-[var(--text)]">Headers & metadata</h2>
            </div>
            <div className="p-6">
              <pre className="max-h-72 overflow-auto rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-4 font-mono text-[12px] leading-relaxed text-[var(--text-muted)]">
                {JSON.stringify(
                  {
                    headers: detail.headers ?? {},
                    tags: detail.tags ?? [],
                    attachments: detail.attachments ?? [],
                  },
                  null,
                  2,
                )}
              </pre>
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="surface-card overflow-hidden">
            <div className="border-b border-[var(--border)] px-6 py-4">
              <h2 className="text-[13px] font-medium text-[var(--text)]">Events</h2>
            </div>
            <div className="p-6">
              {detail.events.length === 0 ? (
                <p className="text-[13px] text-[var(--text-muted)]">No events yet.</p>
              ) : (
                <ol className="relative ml-1 space-y-4 border-l border-[var(--border)] pl-5">
                  {detail.events.map((ev) => (
                    <li key={ev.id} className="relative">
                      <span className="absolute -left-[27px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--surface)] ring-1 ring-[var(--border)]">
                        <TimelineIcon type={ev.type} />
                      </span>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium capitalize text-[var(--text)]">{ev.type}</div>
                          {ev.recipient ? (
                            <div className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]">{ev.recipient}</div>
                          ) : null}
                        </div>
                        <time
                          className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]"
                          title={formatFull(ev.createdAt)}
                          dateTime={ev.createdAt}
                        >
                          {new Date(ev.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                        </time>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
