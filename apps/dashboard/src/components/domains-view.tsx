"use client";

import { Globe, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { DnsRecordItem } from "@/lib/dns-records";
import { CopyButton } from "./copy-button";
import { Modal } from "./modal";
import { RelativeTime } from "./relative-time";

interface DomainItem {
  id: string;
  name: string;
  status: "pending" | "verified" | "failed";
  region: string;
  verifiedAt: string | null;
  createdAt: string;
  records: DnsRecordItem[];
}

function DomainStatus({ status }: { status: DomainItem["status"] }) {
  const styles = {
    verified: "border-[rgba(70,196,138,0.28)] bg-[rgba(70,196,138,0.10)] text-[#7dd9af]",
    pending: "border-[rgba(229,162,61,0.28)] bg-[rgba(229,162,61,0.10)] text-[#e7bf74]",
    failed: "border-[rgba(224,98,98,0.28)] bg-[rgba(224,98,98,0.10)] text-[#f08a8a]",
  } as const;
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize transition-colors duration-200 ${styles[status]}`}>
      {status}
    </span>
  );
}

export function DomainsView() {
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [provider, setProvider] = useState("smtp");
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
      setOpen(false);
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
      if (expandedId === id) setExpandedId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--text)]">Domains</h1>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
            Add and verify domains to send emails. Provider: <span className="font-mono text-[12px] text-[var(--text)]">{provider}</span>
          </p>
        </div>
        <button type="button" onClick={() => { setError(null); setOpen(true); }} className="ui-btn-primary">
          <Plus className="h-3.5 w-3.5" />
          Add domain
        </button>
      </div>

      <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                <th className="px-4 py-3 font-medium">Domain</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Region</th>
                <th className="px-4 py-3 font-medium">Added</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-16 text-center text-[13px] text-[var(--text-muted)]">Loading domains...</td>
                </tr>
              ) : domains.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-16 text-center">
                    <div className="mx-auto max-w-sm">
                      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--panel)]">
                        <Globe className="h-4 w-4 text-[var(--text-muted)]" />
                      </div>
                      <p className="text-[13px] font-medium text-[var(--text)]">No domains</p>
                      <p className="mt-1 text-[13px] text-[var(--text-muted)]">Add a domain to start sending emails.</p>
                      <button type="button" onClick={() => { setError(null); setOpen(true); }} className="ui-btn-primary mt-4">
                        <Plus className="h-3.5 w-3.5" />
                        Add domain
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                domains.flatMap((domain) => {
                  const expanded = expandedId === domain.id;
                  const rows = [
                    <tr
                      key={domain.id}
                      onClick={() => setExpandedId(expanded ? null : domain.id)}
                      className="cursor-pointer border-b border-[var(--border)] transition-colors hover:bg-[var(--panel)]"
                    >
                      <td className="px-4 py-3 text-[13px] text-[var(--text)]">
                        <div className="flex items-center gap-2.5">
                          <Globe className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.75} />
                          <span className="font-medium">{domain.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3"><DomainStatus status={domain.status} /></td>
                      <td className="px-4 py-3 font-mono text-[12px] text-[var(--text-muted)]">{domain.region}</td>
                      <td className="px-4 py-3"><RelativeTime value={domain.createdAt} /></td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleDelete(domain.id); }}
                          className="ui-btn-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>,
                  ];

                  if (expanded) {
                    rows.push(
                      <tr key={`${domain.id}-records`} className="border-b border-[var(--border)] last:border-b-0">
                        <td colSpan={5} className="bg-[var(--bg-subtle)] px-4 py-4">
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-[13px] font-medium text-[var(--text)]">DNS records</p>
                              <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                                {provider === "smtp"
                                  ? "Domains are marked verified in SMTP mode. These records are shown for SES readiness."
                                  : "Add these records to your DNS provider to verify the domain."}
                              </p>
                            </div>
                            <span className="font-mono text-[11px] text-[var(--text-muted)]">{domain.id}</span>
                          </div>
                          <div className="overflow-x-auto rounded-md border border-[var(--border)] bg-[var(--bg)]">
                            <table className="w-full min-w-[680px] border-collapse text-left">
                              <thead>
                                <tr className="border-b border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                                  <th className="px-3 py-2.5 font-medium">Type</th>
                                  <th className="px-3 py-2.5 font-medium">Name</th>
                                  <th className="px-3 py-2.5 font-medium">Value</th>
                                  <th className="px-3 py-2.5 font-medium">Purpose</th>
                                </tr>
                              </thead>
                              <tbody>
                                {domain.records.map((rec, idx) => (
                                  <tr key={`${domain.id}-${rec.record}-${idx}`} className="border-b border-[var(--border)] last:border-b-0 align-top">
                                    <td className="px-3 py-2.5 font-mono text-[12px] text-[var(--text)]">{rec.type}</td>
                                    <td className="px-3 py-2.5">
                                      <div className="flex items-start gap-2">
                                        <span className="min-w-0 break-all font-mono text-[12px] text-[var(--text-muted)]">{rec.name}</span>
                                        <CopyButton value={rec.name} label="Copy name" />
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <div className="flex items-start gap-2">
                                        <span className="min-w-0 break-all font-mono text-[12px] text-[var(--text-muted)]">{rec.value}</span>
                                        <CopyButton value={rec.value} label="Copy value" />
                                      </div>
                                    </td>
                                    <td className="px-3 py-2.5 text-[12px] text-[var(--text-muted)]">
                                      {rec.record}
                                      {rec.informational ? <span className="ml-2 text-[11px] text-[#b9a06a]">(info)</span> : null}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>,
                    );
                  }
                  return rows;
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => { if (!submitting) { setOpen(false); setError(null); } }}
        title="Add domain"
        description="Add a sending domain to your workspace."
        footer={
          <>
            <button type="button" onClick={() => { setOpen(false); setError(null); }} className="ui-btn-secondary" disabled={submitting}>
              Cancel
            </button>
            <button type="submit" form="add-domain-form" className="ui-btn-primary" disabled={submitting}>
              {submitting ? "Adding..." : "Add domain"}
            </button>
          </>
        }
      >
        <form id="add-domain-form" onSubmit={handleAdd} className="space-y-4">
          <div>
            <label htmlFor="domain-name" className="ui-label">Domain</label>
            <input
              id="domain-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mail.example.com"
              className="ui-input"
              autoFocus
            />
            <p className="mt-2 text-[12px] text-[var(--text-muted)]">
              Use a subdomain like <span className="font-mono">mail.example.com</span> for better deliverability isolation.
            </p>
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
