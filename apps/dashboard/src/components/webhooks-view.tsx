"use client";

import { CheckCircle2, Plus, RefreshCw, RotateCw, Trash2, Webhook } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CopyButton } from "./copy-button";
import { Modal } from "./modal";
import { RelativeTime } from "./relative-time";

const EVENT_OPTIONS = [
  "email.sent",
  "email.delivered",
  "email.bounced",
  "email.failed",
  "email.suppressed",
  "email.uncertain",
  "email.canceled",
] as const;

type EventOption = (typeof EVENT_OPTIONS)[number];

interface Endpoint {
  id: string;
  url: string;
  events: string[];
  active: boolean;
  created_at: string;
  updated_at: string;
}

interface Delivery {
  id: string;
  endpoint_id: string;
  endpoint_url: string | null;
  email_event_id: string | null;
  event_type: string;
  status: string;
  attempts: number;
  response_code: number | null;
  response_body: string | null;
  last_error: string | null;
  next_retry_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

const DELIVERY_STYLES: Record<string, string> = {
  pending: "text-[#7d500d] border-[rgba(196,132,29,0.28)] bg-[rgba(196,132,29,0.14)]",
  retrying: "text-[#7d500d] border-[rgba(196,132,29,0.28)] bg-[rgba(196,132,29,0.14)]",
  delivered: "text-[#225c42] border-[rgba(47,122,89,0.26)] bg-[rgba(47,122,89,0.12)]",
  failed: "text-[#8e2828] border-[rgba(176,58,58,0.25)] bg-[rgba(176,58,58,0.10)]",
};

function deliveryStyle(status: string) {
  return (
    DELIVERY_STYLES[status] ??
    "text-[var(--text-muted)] border-[var(--border)] bg-[var(--panel)]"
  );
}

export function WebhooksView() {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [selected, setSelected] = useState<Set<EventOption>>(
    new Set<EventOption>(["email.sent", "email.failed", "email.suppressed"]),
  );
  const [creating, setCreating] = useState(false);

  const [secret, setSecret] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/webhooks", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to load webhooks.");
      }
      const data = (await res.json()) as {
        data: Endpoint[];
        deliveries: Delivery[];
      };
      setEndpoints(data.data ?? []);
      setDeliveries(data.deliveries ?? []);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to load webhooks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 3000);
    return () => window.clearInterval(timer);
  }, [load]);

  function toggleEvent(ev: EventOption) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(ev)) next.delete(ev);
      else next.add(ev);
      return next;
    });
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setNotice(null);

    try {
      const res = await fetch("/api/dashboard/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, events: [...selected], active: true }),
      });
      const body = (await res.json()) as {
        error?: string;
        secret?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? "Failed to add endpoint.");
      }

      setUrl("");
      setSelected(new Set<EventOption>(["email.sent", "email.failed"]));
      setOpen(false);
      if (body.secret) setSecret(body.secret);
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to add endpoint.");
    } finally {
      setCreating(false);
    }
  }

  async function patchEndpoint(id: string, payload: Record<string, unknown>) {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/dashboard/webhooks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to update endpoint.");
      }
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to update endpoint.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteEndpoint(id: string) {
    if (!window.confirm("Delete this webhook endpoint and its delivery log?")) {
      return;
    }
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/dashboard/webhooks/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to delete endpoint.");
      }
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to delete endpoint.");
    } finally {
      setBusyId(null);
    }
  }

  async function rotateSecret(id: string) {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/dashboard/webhooks/${id}/rotate-secret`, {
        method: "POST",
      });
      const body = (await res.json()) as { error?: string; secret?: string };
      if (!res.ok) {
        throw new Error(body.error ?? "Failed to rotate signing secret.");
      }
      if (body.secret) setSecret(body.secret);
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Failed to rotate signing secret.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function resendDelivery(id: string) {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/dashboard/webhooks/deliveries/${id}/resend`,
        { method: "POST" },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to resend webhook.");
      }
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to resend webhook.");
    } finally {
      setBusyId(null);
    }
  }

  const endpointById = new Map(endpoints.map((endpoint) => [endpoint.id, endpoint]));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--text)]">Webhooks</h1>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            Receive signed HTTP callbacks when email events occur.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { setNotice(null); setOpen(true); }}
          className="ui-btn-primary"
        >
          <Plus className="h-3.5 w-3.5" />
          Add endpoint
        </button>
      </div>

      {notice ? (
        <div className="rounded-[9px] border border-[rgba(176,58,58,0.28)] bg-[rgba(176,58,58,0.08)] px-3 py-2 text-[12px] text-[#8e2828]">
          {notice}
        </div>
      ) : null}

      <section className="surface-card overflow-hidden">
        <div className="border-b border-[var(--border)] px-4 py-2.5">
          <h2 className="text-[13px] font-medium text-[var(--text)]">Endpoints</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                <th className="px-4 py-2.5 font-medium">URL</th>
                <th className="px-4 py-2.5 font-medium">Events</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Created</th>
                <th className="px-4 py-2.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-14 text-center text-[13px] text-[var(--text-muted)]">
                    Loading endpoints…
                  </td>
                </tr>
              ) : endpoints.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center">
                    <div className="mx-auto max-w-sm">
                      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--panel)]">
                        <Webhook className="h-4 w-4 text-[var(--text-muted)]" />
                      </div>
                      <p className="text-[13px] font-medium text-[var(--text)]">No endpoints</p>
                      <p className="mt-2 text-[14px] leading-7 text-[var(--text-muted)]">
                        Add an endpoint to receive webhook events.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                endpoints.map((endpoint) => (
                  <tr key={endpoint.id} className="border-b border-[var(--border)] last:border-0">
                    <td className="px-4 py-2.5 font-mono text-[12px] text-[var(--text)]">
                      {endpoint.url}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {endpoint.events.map((ev) => (
                          <span
                            key={ev}
                            className="rounded border border-[var(--border)] bg-[var(--panel)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]"
                          >
                            {ev}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        disabled={busyId === endpoint.id}
                        onClick={() => void patchEndpoint(endpoint.id, { active: !endpoint.active })}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[12px] ${
                          endpoint.active
                            ? "border-[rgba(47,122,89,0.26)] bg-[rgba(47,122,89,0.12)] text-[#225c42]"
                            : "border-[var(--border)] bg-[var(--panel)] text-[var(--text-muted)]"
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${endpoint.active ? "bg-[var(--success)]" : "bg-[var(--text-muted)]"}`} />
                        {endpoint.active ? "Active" : "Paused"}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-[var(--text-muted)]">
                      <RelativeTime value={endpoint.created_at} />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyId === endpoint.id}
                          onClick={() => void rotateSecret(endpoint.id)}
                          className="ui-btn-secondary h-7 px-2 text-[12px]"
                          title="Rotate signing secret"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                          Rotate
                        </button>
                        <button
                          type="button"
                          disabled={busyId === endpoint.id}
                          onClick={() => void deleteEndpoint(endpoint.id)}
                          className="ui-btn-secondary h-7 px-2 text-[12px] text-[#8e2828]"
                          title="Delete endpoint"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
          <h2 className="text-[13px] font-medium text-[var(--text)]">Delivery log</h2>
          <button
            type="button"
            onClick={() => void load()}
            className="ui-btn-secondary h-7 px-2 text-[12px]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                <th className="px-4 py-2.5 font-medium">Created</th>
                <th className="px-4 py-2.5 font-medium">Event</th>
                <th className="px-4 py-2.5 font-medium">Endpoint</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Attempts</th>
                <th className="px-4 py-2.5 font-medium">Response</th>
                <th className="px-4 py-2.5 font-medium">Next retry</th>
                <th className="px-4 py-2.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {deliveries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-16 text-center text-[13px] text-[var(--text-muted)]">
                    No webhook deliveries yet.
                  </td>
                </tr>
              ) : (
                deliveries.map((delivery) => (
                  <tr key={delivery.id} className="border-b border-[var(--border)] last:border-0">
                    <td className="px-4 py-2.5 text-[13px] text-[var(--text-muted)]">
                      <RelativeTime value={delivery.created_at} />
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-[var(--text)]">
                      {delivery.event_type}
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-2.5 font-mono text-[12px] text-[var(--text-muted)]">
                      {delivery.endpoint_url ?? endpointById.get(delivery.endpoint_id)?.url ?? delivery.endpoint_id}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[12px] ${deliveryStyle(delivery.status)}`}>
                        {delivery.status}
                      </span>
                      {delivery.last_error ? (
                        <p className="mt-1 max-w-[260px] truncate text-[11px] text-[#8e2828]" title={delivery.last_error}>
                          {delivery.last_error}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-[var(--text-muted)]">
                      {delivery.attempts}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-[var(--text-muted)]">
                      {delivery.response_code ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-[var(--text-muted)]">
                      {delivery.next_retry_at ? (
                        <RelativeTime value={delivery.next_retry_at} />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        disabled={busyId === delivery.id}
                        onClick={() => void resendDelivery(delivery.id)}
                        className="ui-btn-secondary h-7 px-2 text-[12px]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Resend
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add endpoint"
        description="Configure a URL to receive signed webhook events."
        wide
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} className="ui-btn-secondary">
              Cancel
            </button>
            <button type="submit" form="add-webhook-form" className="ui-btn-primary" disabled={creating}>
              {creating ? "Adding…" : "Add endpoint"}
            </button>
          </>
        }
      >
        <form id="add-webhook-form" onSubmit={(e) => void onCreate(e)} className="space-y-4">
          <div>
            <label htmlFor="webhook-url" className="ui-label">Endpoint URL</label>
            <input
              id="webhook-url"
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/webhooks/dispatchr"
              className="ui-input font-mono text-[12px]"
              autoFocus
            />
          </div>
          <div>
            <div className="ui-label">Events</div>
            <div className="space-y-2 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              {EVENT_OPTIONS.map((ev) => (
                <label key={ev} className="flex items-center gap-2.5 text-[13px] text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={selected.has(ev)}
                    onChange={() => toggleEvent(ev)}
                    className="h-3.5 w-3.5 rounded border-[var(--border)] bg-white accent-[#2752e7]"
                  />
                  <span className="font-mono text-[12px] text-[var(--text-muted)]">{ev}</span>
                </label>
              ))}
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={secret !== null}
        onClose={() => setSecret(null)}
        title="Signing secret"
        description="Copy this secret now. It will not be shown again."
        wide
        footer={
          <button type="button" onClick={() => setSecret(null)} className="ui-btn-primary">
            Done
          </button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-md border border-[rgba(47,122,89,0.26)] bg-[rgba(47,122,89,0.10)] px-3 py-2 text-[12px] text-[#225c42]">
            <CheckCircle2 className="h-4 w-4" />
            Save this secret in your receiver before closing this dialog.
          </div>
          <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2">
            <code className="min-w-0 flex-1 break-all font-mono text-[12px] text-[var(--text)]">
              {secret}
            </code>
            {secret ? <CopyButton value={secret} label="Copy signing secret" /> : null}
          </div>
        </div>
      </Modal>
    </div>
  );
}
