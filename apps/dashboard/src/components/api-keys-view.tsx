"use client";

import { Check, Copy, KeyRound, Plus, ShieldAlert, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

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

  const [name, setName] = useState("");
  const [permission, setPermission] = useState<"full" | "sending">("full");
  const [domainId, setDomainId] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [revealedToken, setRevealedToken] = useState<{
    name: string;
    token: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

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

      setRevealedToken({
        name: json.name || name.trim(),
        token: json.token,
      });
      setCopied(false);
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

  async function handleCopyToken() {
    if (!revealedToken) return;
    await navigator.clipboard.writeText(revealedToken.token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-400">
          04 // ACCESS TOKENS
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
          API Keys
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Tokens are shown once on creation and persisted solely as SHA-256
          hashes.
        </p>
      </div>

      {/* Create key form */}
      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded border border-white/[0.08] bg-[#0b0e14] p-4 md:grid-cols-4 md:items-end"
      >
        <div>
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            Key Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Production App"
            className="w-full rounded border border-white/[0.1] bg-[#06070a] px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            Permission
          </label>
          <select
            value={permission}
            onChange={(e) =>
              setPermission(e.target.value as "full" | "sending")
            }
            className="w-full rounded border border-white/[0.1] bg-[#06070a] px-3 py-2 font-mono text-xs text-slate-200 focus:border-emerald-400/50 focus:outline-none"
          >
            <option value="full">FULL ACCESS</option>
            <option value="sending">SENDING ONLY</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
            Domain Scope
          </label>
          <select
            value={domainId}
            onChange={(e) => setDomainId(e.target.value)}
            className="w-full rounded border border-white/[0.1] bg-[#06070a] px-3 py-2 font-mono text-xs text-slate-200 focus:border-emerald-400/50 focus:outline-none"
          >
            <option value="">All workspace domains</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center justify-center gap-2 rounded border border-emerald-400/45 bg-emerald-500/15 px-4 py-2 font-mono text-xs font-medium tracking-wider text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          {creating ? "MINTING..." : "CREATE KEY"}
        </button>
      </form>

      {error && (
        <div className="rounded border border-red-400/35 bg-red-500/10 px-4 py-2.5 font-mono text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Keys table */}
      <div className="overflow-hidden rounded border border-white/[0.08] bg-[#0b0e14]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#080a0f] font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Prefix</th>
              <th className="px-4 py-3">Permission</th>
              <th className="px-4 py-3">Scope</th>
              <th className="px-4 py-3">Last Used</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {loading ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center font-mono text-xs text-slate-500"
                >
                  LOADING KEYS...
                </td>
              </tr>
            ) : keys.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center font-mono text-xs text-slate-500"
                >
                  No API keys yet. Create one above to authenticate SDK or curl
                  requests.
                </td>
              </tr>
            ) : (
              keys.map((k) => (
                <tr key={k.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-medium text-white">
                    <span className="inline-flex items-center gap-2">
                      <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                      {k.name}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-emerald-300">
                    {k.prefix}...
                  </td>
                  <td className="px-4 py-3 font-mono uppercase text-slate-300">
                    {k.permission}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-400">
                    {k.domainName ?? "all domains"}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-400">
                    {k.lastUsedAt
                      ? new Date(k.lastUsedAt).toLocaleString()
                      : "never"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(k.id)}
                      className="inline-flex items-center gap-1 rounded border border-white/[0.09] px-2.5 py-1 font-mono text-[11px] text-slate-400 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      REVOKE
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* One-time token modal */}
      {revealedToken && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-lg border border-emerald-400/40 bg-[#0b0e14] shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-emerald-300">
                <ShieldAlert className="h-4 w-4" />
                ONE-TIME API KEY REVEAL
              </div>
              <button
                type="button"
                onClick={() => setRevealedToken(null)}
                className="text-slate-400 hover:text-white"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <p className="text-sm text-slate-300">
                Copy the key for{" "}
                <span className="font-medium text-white">
                  {revealedToken.name}
                </span>{" "}
                now. Dispatchr stores only its SHA-256 hash and cannot display
                this token again.
              </p>

              <div className="flex items-center justify-between gap-3 rounded border border-emerald-400/35 bg-[#06070a] p-3 font-mono text-xs text-emerald-200">
                <span className="break-all select-all">
                  {revealedToken.token}
                </span>
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      COPIED
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      COPY
                    </>
                  )}
                </button>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setRevealedToken(null)}
                  className="rounded border border-white/[0.12] px-4 py-2 font-mono text-xs text-slate-200 hover:bg-white/[0.05]"
                >
                  I HAVE SAVED THIS KEY
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
