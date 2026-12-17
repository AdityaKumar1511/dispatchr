"use client";

import { Check, Copy, Globe, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { DnsRecordItem } from "@/lib/dns-records";

interface DomainItem {
  id: string;
  name: string;
  status: "pending" | "verified" | "failed";
  region: string;
  verifiedAt: string | null;
  createdAt: string;
  records: DnsRecordItem[];
}

export function DomainsView() {
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [provider, setProvider] = useState("smtp");
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);

  const loadDomains = useCallback(async () => {
    const res = await fetch("/api/dashboard/domains", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as {
        provider: string;
        data: DomainItem[];
      };
      setProvider(json.provider);
      setDomains(json.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadDomains();
  }, [loadDomains]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/dashboard/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || `Failed with HTTP ${res.status}`);
        return;
      }
      setName("");
      await loadDomains();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/dashboard/domains/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDomains((prev) => prev.filter((d) => d.id !== id));
    }
  }

  async function copyText(val: string) {
    await navigator.clipboard.writeText(val);
    setCopiedValue(val);
    setTimeout(() => setCopiedValue(null), 1600);
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-400">
          03 // SENDING IDENTITIES
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
          Domains
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Active provider:{" "}
          <span className="font-mono text-emerald-300">
            {provider.toUpperCase()}
          </span>
          {provider === "smtp"
            ? " — domains are verified immediately; DKIM/SPF/DMARC cards are shown for DNS readiness."
            : " — add the DKIM, SPF, and DMARC records below to verify sending."}
        </p>
      </div>

      {/* Add domain form */}
      <form
        onSubmit={handleAdd}
        className="flex flex-col gap-3 rounded border border-white/[0.08] bg-[#0b0e14] p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            Sending Domain
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="mail.yourdomain.com"
            className="w-full rounded border border-white/[0.1] bg-[#06070a] px-3 py-2 font-mono text-sm text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded border border-emerald-400/45 bg-emerald-500/15 px-4 py-2 font-mono text-xs font-medium tracking-wider text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          {submitting ? "ADDING..." : "ADD DOMAIN"}
        </button>
      </form>

      {error && (
        <div className="rounded border border-red-400/35 bg-red-500/10 px-4 py-2.5 font-mono text-xs text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded border border-white/[0.08] bg-[#0b0e14] p-8 text-center font-mono text-xs text-slate-500">
          LOADING DOMAINS...
        </div>
      ) : domains.length === 0 ? (
        <div className="rounded border border-white/[0.08] bg-[#0b0e14] p-8 text-center font-mono text-xs text-slate-500">
          No sending domains registered yet. Add one above to inspect its DNS
          records.
        </div>
      ) : (
        <div className="space-y-4">
          {domains.map((domain) => (
            <section
              key={domain.id}
              className="overflow-hidden rounded border border-white/[0.08] bg-[#0b0e14]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#080a0f] px-4 py-3">
                <div className="flex items-center gap-3">
                  <Globe className="h-4 w-4 text-emerald-400" />
                  <span className="font-mono text-sm font-medium text-white">
                    {domain.name}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${
                      domain.status === "verified"
                        ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.18)]"
                        : domain.status === "failed"
                          ? "border-red-400/40 bg-red-500/10 text-red-300"
                          : "border-amber-400/40 bg-amber-500/10 text-amber-300"
                    }`}
                  >
                    {domain.status}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(domain.id)}
                  className="inline-flex items-center gap-1.5 rounded border border-white/[0.09] px-2.5 py-1 font-mono text-[11px] text-slate-400 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  DELETE
                </button>
              </div>

              <div className="grid gap-3 p-4 md:grid-cols-3">
                {domain.records.map((rec, idx) => (
                  <div
                    key={`${domain.id}-${rec.record}-${idx}`}
                    className="rounded border border-white/[0.07] bg-[#06070a] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-emerald-300">
                        {rec.record} · {rec.type}
                      </span>
                      {rec.informational && (
                        <span className="rounded border border-white/[0.08] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                          INFO
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-2 font-mono text-[11px]">
                      <div>
                        <div className="text-[10px] uppercase text-slate-500">
                          Host / Name
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-slate-200">
                          <span className="truncate">{rec.name}</span>
                          <button
                            type="button"
                            onClick={() => copyText(rec.name)}
                            className="shrink-0 text-slate-500 hover:text-emerald-300"
                            aria-label={`Copy ${rec.record} host`}
                          >
                            {copiedValue === rec.name ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] uppercase text-slate-500">
                          Value
                        </div>
                        <div className="mt-0.5 flex items-start justify-between gap-2 text-slate-300">
                          <span className="break-all">{rec.value}</span>
                          <button
                            type="button"
                            onClick={() => copyText(rec.value)}
                            className="shrink-0 text-slate-500 hover:text-emerald-300"
                            aria-label={`Copy ${rec.record} value`}
                          >
                            {copiedValue === rec.value ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
