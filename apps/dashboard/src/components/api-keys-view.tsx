"use client";

import { KeyRound, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CopyButton } from "./copy-button";
import { Modal } from "./modal";
import { RelativeTime } from "./relative-time";

interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  permission: "full" | "sending";
  domainId: string | null;
  domainName: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

interface DomainOption {
  id: string;
  name: string;
}

export function ApiKeysView() {
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [domains, setDomains] = useState<DomainOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [permission, setPermission] = useState<"full" | "sending">("full");
  const [domainId, setDomainId] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [revealedToken, setRevealedToken] = useState<{
    name: string;
    token: string;
  } | null>(null);

  const loadKeys = useCallback(async () => {
    const res = await fetch("/api/dashboard/api-keys", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as {
        data: ApiKeyRow[];
        domains: DomainOption[];
      };
      setKeys(json.data);
      setDomains(json.domains);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/dashboard/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          permission,
          domainId: domainId || null,
        }),
      });
      const json = (await res.json()) as {
        token?: string;
        name?: string;
        error?: string;
      };
      if (!res.ok || !json.token) {
        setError(json.error || `Failed with HTTP ${res.status}`);
        return;
      }

      setOpen(false);
      setRevealedToken({
        name: json.name || name.trim(),
        token: json.token,
      });
      setName("");
      setPermission("full");
      setDomainId("");
      await loadKeys();
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/dashboard/api-keys/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setKeys((prev) => prev.filter((k) => k.id !== id));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--text)]">API keys</h1>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            Create and manage API keys for authenticating requests.
          </p>
        </div>
        <button type="button" onClick={() => { setError(null); setOpen(true); }} className="ui-btn-primary">
          <Plus className="h-3.5 w-3.5" />
          Create API key
        </button>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="px-4 py-2.5 font-medium">Token</th>
                <th className="px-4 py-2.5 font-medium">Permission</th>
                <th className="px-4 py-2.5 font-medium">Domain</th>
                <th className="px-4 py-2.5 font-medium">Last used</th>
                <th className="px-4 py-2.5 font-medium">Created</th>
                <th className="px-4 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center text-[13px] text-[var(--text-muted)]">Loading API keys...</td>
                </tr>
              ) : keys.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <div className="mx-auto max-w-sm">
                      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--panel)]">
                        <KeyRound className="h-4 w-4 text-[var(--text-muted)]" />
                      </div>
                      <p className="text-[13px] font-medium text-[var(--text)]">No API keys</p>
                      <p className="mt-2 text-[14px] leading-7 text-[var(--text-muted)]">Create an API key to authenticate requests.</p>
                      <button type="button" onClick={() => { setError(null); setOpen(true); }} className="ui-btn-primary mt-4">
                        <Plus className="h-3.5 w-3.5" />
                        Create API key
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id} className="border-b border-[var(--border)] last:border-b-0 transition-colors hover:bg-[var(--panel)]">
                    <td className="px-4 py-2.5 text-[13px] font-medium text-[var(--text)]">{k.name}</td>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-[var(--text-muted)]">{k.prefix}...</td>
                    <td className="px-4 py-2.5 text-[13px] text-[var(--text-muted)]">
                      {k.permission === "full" ? "Full access" : "Sending access"}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-[var(--text-muted)]">{k.domainName ?? "All domains"}</td>
                    <td className="px-4 py-2.5">
                      {k.lastUsedAt ? <RelativeTime value={k.lastUsedAt} /> : <span className="text-[13px] text-[var(--text-muted)]">Never</span>}
                    </td>
                    <td className="px-4 py-2.5"><RelativeTime value={k.createdAt} /></td>
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => handleDelete(k.id)} className="ui-btn-danger">
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke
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
        onClose={() => { if (!creating) { setOpen(false); setError(null); } }}
        title="Create API key"
        description="API keys authenticate requests to the Dispatchr API."
        footer={
          <>
            <button type="button" onClick={() => { setOpen(false); setError(null); }} className="ui-btn-secondary" disabled={creating}>Cancel</button>
            <button type="submit" form="create-key-form" className="ui-btn-primary" disabled={creating}>
              {creating ? "Creating..." : "Create"}
            </button>
          </>
        }
      >
        <form id="create-key-form" onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="key-name" className="ui-label">Name</label>
            <input
              id="key-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Production"
              className="ui-input"
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="key-permission" className="ui-label">Permission</label>
            <select
              id="key-permission"
              value={permission}
              onChange={(e) => setPermission(e.target.value as "full" | "sending")}
              className="ui-input"
            >
              <option value="full">Full access</option>
              <option value="sending">Sending access</option>
            </select>
          </div>
          <div>
            <label htmlFor="key-domain" className="ui-label">Domain</label>
            <select
              id="key-domain"
              value={domainId}
              onChange={(e) => setDomainId(e.target.value)}
              className="ui-input"
            >
              <option value="">All domains</option>
              {domains.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          {error ? (
            <div className="rounded-[9px] border border-[rgba(176,58,58,0.28)] bg-[rgba(176,58,58,0.08)] px-3 py-2 text-[12px] text-[#8e2828]">
              {error}
            </div>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={!!revealedToken}
        onClose={() => setRevealedToken(null)}
        title="API key created"
        description="Copy your API key now. You won't be able to see it again."
        footer={
          <button type="button" onClick={() => setRevealedToken(null)} className="ui-btn-primary">Done</button>
        }
      >
        {revealedToken ? (
          <div className="space-y-4">
            <div>
              <div className="ui-label">API key</div>
              <div className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2">
                <code className="min-w-0 flex-1 break-all font-mono text-[12px] text-[var(--text)]">
                  {revealedToken.token}
                </code>
                <CopyButton value={revealedToken.token} label="Copy API key" />
              </div>
            </div>
            <p className="text-[12px] text-[var(--text-muted)]">
              Store this key securely. For security reasons, it cannot be shown again.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
