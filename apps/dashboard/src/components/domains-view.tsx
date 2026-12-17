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
      <div className="border-b border-[rgba(238,227,209,0.16)] pb-5">
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f85e34]">
          03 // SENDING IDENTITIES
        </div>
        <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-[-0.02em] text-[#eee3d1] sm:text-5xl">
          Verified{" "}
          <em className="font-serif font-normal italic lowercase text-[#f8a351]">
            domains
          </em>
        </h1>
        <p className="mt-2 text-sm text-[rgba(238,227,209,0.68)]">
          Active provider:{" "}
          <span className="font-mono text-xs font-bold text-[#f85e34]">
            {provider.toUpperCase()}
          </span>
          {provider === "smtp"
            ? " — domains are marked verified immediately; DKIM / SPF / DMARC cards stay visible for SES readiness."
            : " — add the DKIM, SPF, and DMARC records below to verify sending."}
        </p>
      </div>

      {/* Add domain form */}
      <form
        onSubmit={handleAdd}
        className="mv-plate flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            Sending Domain
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="mail.yourdomain.com"
            className="mv-input w-full px-3 py-2 font-mono text-sm"
          />
        </div>
        <button type="submit" disabled={submitting} className="rect-btn">
          <Plus className="h-3.5 w-3.5" />
          <span>{submitting ? "ADDING..." : "ADD DOMAIN"}</span>
        </button>
      </form>

      {error && (
        <div className="border border-[#ce1f1a]/60 bg-[#ce1f1a]/15 px-4 py-2.5 font-mono text-xs text-[#ff9b93]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mv-plate p-8 text-center font-mono text-xs text-[rgba(238,227,209,0.5)]">
          LOADING DOMAINS...
        </div>
      ) : domains.length === 0 ? (
        <div className="mv-plate p-8 text-center font-mono text-xs text-[rgba(238,227,209,0.5)]">
          No sending domains registered yet. Add one above to inspect its DNS
          records.
        </div>
      ) : (
        <div className="space-y-4">
          {domains.map((domain) => (
            <section key={domain.id} className="mv-plate overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(238,227,209,0.14)] bg-[#020202] px-4 py-3">
                <div className="flex items-center gap-3">
                  <Globe className="h-4 w-4 text-[#f85e34]" />
                  <span className="font-mono text-sm font-bold text-[#eee3d1]">
                    {domain.name}
                  </span>
                  <span
                    className={`border px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] ${
                      domain.status === "verified"
                        ? "border-[#4ade80]/40 bg-[#4ade80]/10 text-[#4ade80] shadow-[0_0_12px_rgba(74,222,128,0.18)]"
                        : domain.status === "failed"
                          ? "border-[#ce1f1a]/55 bg-[#ce1f1a]/15 text-[#ff867c]"
                          : "border-[#f8a351]/45 bg-[#f8a351]/10 text-[#f8a351]"
                    }`}
                  >
                    {domain.status}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(domain.id)}
                  className="inline-flex items-center gap-1.5 border border-[rgba(238,227,209,0.18)] px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-[rgba(238,227,209,0.68)] transition hover:border-[#ce1f1a]/70 hover:bg-[#ce1f1a]/15 hover:text-[#ff867c]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  DELETE
                </button>
              </div>

              <div className="grid gap-3 p-4 md:grid-cols-3">
                {domain.records.map((rec, idx) => (
                  <div
                    key={`${domain.id}-${rec.record}-${idx}`}
                    className="border border-[rgba(238,227,209,0.14)] bg-[#020202] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-bold tracking-[0.14em] text-[#f85e34]">
                        {rec.record} · {rec.type}
                      </span>
                      {rec.informational && (
                        <span className="border border-[rgba(238,227,209,0.16)] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#f8a351]">
                          INFO
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-2.5 font-mono text-[11px]">
                      <div>
                        <div className="text-[9.5px] uppercase text-[rgba(238,227,209,0.45)]">
                          Host / Name
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-[#eee3d1]">
                          <span className="truncate">{rec.name}</span>
                          <button
                            type="button"
                            onClick={() => copyText(rec.name)}
                            className="shrink-0 text-[rgba(238,227,209,0.5)] hover:text-[#f8a351]"
                            aria-label={`Copy ${rec.record} host`}
                          >
                            {copiedValue === rec.name ? (
                              <Check className="h-3.5 w-3.5 text-[#4ade80]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="text-[9.5px] uppercase text-[rgba(238,227,209,0.45)]">
                          Value
                        </div>
                        <div className="mt-0.5 flex items-start justify-between gap-2 text-[rgba(238,227,209,0.82)]">
                          <span className="break-all">{rec.value}</span>
                          <button
                            type="button"
                            onClick={() => copyText(rec.value)}
                            className="shrink-0 text-[rgba(238,227,209,0.5)] hover:text-[#f8a351]"
                            aria-label={`Copy ${rec.record} value`}
                          >
                            {copiedValue === rec.value ? (
                              <Check className="h-3.5 w-3.5 text-[#4ade80]" />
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
