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
      <div className="border-b border-[rgba(238,227,209,0.16)] pb-5">
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f85e34]">
          05 // DELIVERY PROTECTION
        </div>
        <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-[-0.02em] text-[#eee3d1] sm:text-5xl">
          Suppression{" "}
          <em className="font-serif font-normal italic lowercase text-[#f8a351]">
            ledger
          </em>
        </h1>
        <p className="mt-2 text-sm text-[rgba(238,227,209,0.68)]">
          The worker checks this ledger before every send and marks matching
          recipients as{" "}
          <span className="font-mono text-xs text-[#f8a351]">suppressed</span>.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="mv-plate grid gap-3 p-4 md:grid-cols-3 md:items-end"
      >
        <div>
          <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            Recipient Address
          </label>
          <input
            type="email"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="bounced@example.org"
            className="mv-input w-full px-3 py-2 font-mono text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            Reason
          </label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="hard_bounce / complaint / manual"
            className="mv-input w-full px-3 py-2 font-mono text-sm"
          />
        </div>

        <button type="submit" disabled={submitting} className="rect-btn">
          <Plus className="h-3.5 w-3.5" />
          <span>{submitting ? "ADDING..." : "ADD SUPPRESSION"}</span>
        </button>
      </form>

      {error && (
        <div className="border border-[#ce1f1a]/60 bg-[#ce1f1a]/15 px-4 py-2.5 font-mono text-xs text-[#ff9b93]">
          {error}
        </div>
      )}

      <div className="mv-plate overflow-hidden">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[rgba(238,227,209,0.14)] bg-[#020202] font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.52)]">
              <th className="px-4 py-3">Address</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Added</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(238,227,209,0.08)]">
            {loading ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center font-mono text-xs text-[rgba(238,227,209,0.48)]"
                >
                  LOADING SUPPRESSIONS...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center font-mono text-xs text-[rgba(238,227,209,0.48)]"
                >
                  No suppressed addresses.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-[rgba(238,227,209,0.03)]">
                  <td className="px-4 py-3 font-mono text-[#eee3d1]">
                    <span className="inline-flex items-center gap-2">
                      <ShieldBan className="h-3.5 w-3.5 text-[#f85e34]" />
                      {row.address}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#f8a351]">
                    {row.reason}
                  </td>
                  <td className="px-4 py-3 font-mono text-[rgba(238,227,209,0.58)]">
                    {new Date(row.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemove(row.address)}
                      className="inline-flex items-center gap-1 border border-[rgba(238,227,209,0.18)] px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-[rgba(238,227,209,0.68)] transition hover:border-[#ce1f1a]/70 hover:bg-[#ce1f1a]/15 hover:text-[#ff867c]"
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
