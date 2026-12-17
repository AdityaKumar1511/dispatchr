"use client";

import { Plus, ShieldBan, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface SuppressionRow {
  id: string;
  address: string;
  reason: string;
  createdAt: string;
}

export function SuppressionsView() {
  const [rows, setRows] = useState<SuppressionRow[]>([]);
  const [loading, setLoading] = useState(true);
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
    <div className="space-y-6">
      <div>
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-400">
          05 // DELIVERY PROTECTION
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
          Suppressions
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          The worker checks this table before every send and marks matching
          recipients as <span className="font-mono text-violet-300">suppressed</span>.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="grid gap-3 rounded border border-white/[0.08] bg-[#0b0e14] p-4 md:grid-cols-3 md:items-end"
      >
        <div>
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            Recipient Address
          </label>
          <input
            type="email"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="bounced@example.org"
            className="w-full rounded border border-white/[0.1] bg-[#06070a] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            Reason
          </label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="hard_bounce / complaint / manual"
            className="w-full rounded border border-white/[0.1] bg-[#06070a] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded border border-emerald-400/45 bg-emerald-500/15 px-4 py-2 font-mono text-xs font-medium tracking-wider text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          {submitting ? "ADDING..." : "ADD SUPPRESSION"}
        </button>
      </form>

      {error && (
        <div className="rounded border border-red-400/35 bg-red-500/10 px-4 py-2.5 font-mono text-xs text-red-200">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded border border-white/[0.08] bg-[#0b0e14]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#080a0f] font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
              <th className="px-4 py-3">Address</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Added</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {loading ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center font-mono text-xs text-slate-500"
                >
                  LOADING SUPPRESSIONS...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center font-mono text-xs text-slate-500"
                >
                  No suppressed addresses.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-mono text-white">
                    <span className="inline-flex items-center gap-2">
                      <ShieldBan className="h-3.5 w-3.5 text-violet-400" />
                      {row.address}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-violet-200">
                    {row.reason}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-400">
                    {new Date(row.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemove(row.address)}
                      className="inline-flex items-center gap-1 rounded border border-white/[0.09] px-2.5 py-1 font-mono text-[11px] text-slate-400 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      REMOVE
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
