"use client";

import { Plus, ShieldBan, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Modal } from "./modal";
import { RelativeTime } from "./relative-time";

interface SuppressionRow {
  id: string;
  address: string;
  reason: string;
  createdAt: string;
}

export function SuppressionsView() {
  const [rows, setRows] = useState<SuppressionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [reason, setReason] = useState("manual");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSuppressions = useCallback(async () => {
    const res = await fetch("/api/dashboard/suppressions", {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as { data: SuppressionRow[] };
      setRows(json.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadSuppressions();
  }, [loadSuppressions]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/dashboard/suppressions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: address.trim(),
          reason: reason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || `Failed with HTTP ${res.status}`);
        return;
      }
      setAddress("");
      setReason("manual");
      setOpen(false);
      await loadSuppressions();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(addr: string) {
    const res = await fetch(
      `/api/dashboard/suppressions/${encodeURIComponent(addr)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      setRows((prev) => prev.filter((r) => r.address !== addr));
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text)]">Suppressions</h1>
          <p className="mt-2 text-[14px] leading-7 text-[var(--text-muted)]">
            Prevent sending to specific addresses. Suppressed recipients are skipped before delivery.
          </p>
        </div>
        <button type="button" onClick={() => { setError(null); setOpen(true); }} className="ui-btn-primary">
          <Plus className="h-3.5 w-3.5" />
          Add suppression
        </button>
      </div>

      <div className="surface-card rounded-[16px] bg-[var(--bg)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                <th className="px-5 py-4 font-medium">Address</th>
                <th className="px-5 py-4 font-medium">Reason</th>
                <th className="px-5 py-4 font-medium">Created</th>
                <th className="px-5 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-5 py-16 text-center text-[13px] text-[var(--text-muted)]">Loading suppressions...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-16 text-center">
                    <div className="mx-auto max-w-sm">
                      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--panel)]">
                        <ShieldBan className="h-4 w-4 text-[var(--text-muted)]" />
                      </div>
                      <p className="text-[13px] font-medium text-[var(--text)]">No suppressions</p>
                      <p className="mt-2 text-[14px] leading-7 text-[var(--text-muted)]">Add an address to block future deliveries to it.</p>
                      <button type="button" onClick={() => { setError(null); setOpen(true); }} className="ui-btn-primary mt-4">
                        <Plus className="h-3.5 w-3.5" />
                        Add suppression
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="border-b border-[var(--border)] last:border-b-0 transition-colors hover:bg-[var(--panel)]">
                    <td className="px-5 py-4 font-mono text-[12px] text-[var(--text)]">{row.address}</td>
                    <td className="px-5 py-4 text-[13px] text-[var(--text-muted)]">{row.reason}</td>
                    <td className="px-5 py-4"><RelativeTime value={row.createdAt} /></td>
                    <td className="px-5 py-4 text-right">
                      <button type="button" onClick={() => handleRemove(row.address)} className="ui-btn-danger">
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => { if (!submitting) { setOpen(false); setError(null); } }}
        title="Add suppression"
        description="Block future sends to an email address."
        footer={
          <>
            <button type="button" onClick={() => { setOpen(false); setError(null); }} className="ui-btn-secondary" disabled={submitting}>Cancel</button>
            <button type="submit" form="add-suppression-form" className="ui-btn-primary" disabled={submitting}>
              {submitting ? "Adding..." : "Add suppression"}
            </button>
          </>
        }
      >
        <form id="add-suppression-form" onSubmit={handleAdd} className="space-y-4">
          <div>
            <label htmlFor="suppression-address" className="ui-label">Email address</label>
            <input
              id="suppression-address"
              type="email"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="bounced@example.com"
              className="ui-input"
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="suppression-reason" className="ui-label">Reason</label>
            <input
              id="suppression-reason"
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="manual"
              className="ui-input"
            />
            <p className="mt-2 text-[12px] text-[var(--text-muted)]">Examples: manual, hard_bounce, complaint.</p>
          </div>
          {error ? (
            <div className="rounded-md border border-[rgba(224,98,98,0.28)] bg-[rgba(224,98,98,0.08)] px-3 py-2 text-[13px] text-[#f0a0a0]">
              {error}
            </div>
          ) : null}
        </form>
      </Modal>
    </div>
  );
}
