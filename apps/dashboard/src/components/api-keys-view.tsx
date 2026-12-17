"use client";

import {
  Check,
  Copy,
  KeyRound,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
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
      <div className="border-b border-[rgba(238,227,209,0.16)] pb-5">
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f85e34]">
          04 // ACCESS TOKENS
        </div>
        <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-[-0.02em] text-[#eee3d1] sm:text-5xl">
          API{" "}
          <em className="font-serif font-normal italic lowercase text-[#f8a351]">
            keys
          </em>
        </h1>
        <p className="mt-2 text-sm text-[rgba(238,227,209,0.68)]">
          Tokens are shown once on creation and persisted solely as SHA-256
          hashes.
        </p>
      </div>

      {/* Create key form */}
      <form
        onSubmit={handleCreate}
        className="mv-plate grid gap-3 p-4 md:grid-cols-4 md:items-end"
      >
        <div>
          <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            Key Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Production App"
            className="mv-input w-full px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            Permission
          </label>
          <select
            value={permission}
            onChange={(e) =>
              setPermission(e.target.value as "full" | "sending")
            }
            className="mv-input w-full px-3 py-2 font-mono text-xs"
          >
            <option value="full">FULL ACCESS</option>
            <option value="sending">SENDING ONLY</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.62)]">
            Domain Scope
          </label>
          <select
            value={domainId}
            onChange={(e) => setDomainId(e.target.value)}
            className="mv-input w-full px-3 py-2 font-mono text-xs"
          >
            <option value="">All workspace domains</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" disabled={creating} className="rect-btn">
          <Plus className="h-3.5 w-3.5" />
          <span>{creating ? "MINTING..." : "CREATE KEY"}</span>
        </button>
      </form>

      {error && (
        <div className="border border-[#ce1f1a]/60 bg-[#ce1f1a]/15 px-4 py-2.5 font-mono text-xs text-[#ff9b93]">
          {error}
        </div>
      )}

      {/* Keys table */}
      <div className="mv-plate overflow-hidden">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[rgba(238,227,209,0.14)] bg-[#020202] font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.52)]">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Prefix</th>
              <th className="px-4 py-3">Permission</th>
              <th className="px-4 py-3">Scope</th>
              <th className="px-4 py-3">Last Used</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(238,227,209,0.08)]">
            {loading ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center font-mono text-xs text-[rgba(238,227,209,0.48)]"
                >
                  LOADING KEYS...
                </td>
              </tr>
            ) : keys.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center font-mono text-xs text-[rgba(238,227,209,0.48)]"
                >
                  No API keys yet. Create one above to authenticate SDK or curl
                  requests.
                </td>
              </tr>
            ) : (
              keys.map((k) => (
                <tr key={k.id} className="hover:bg-[rgba(238,227,209,0.03)]">
                  <td className="px-4 py-3 font-medium text-[#eee3d1]">
                    <span className="inline-flex items-center gap-2">
                      <KeyRound className="h-3.5 w-3.5 text-[#f85e34]" />
                      {k.name}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#f8a351]">
                    {k.prefix}...
                  </td>
                  <td className="px-4 py-3 font-mono text-[10.5px] font-bold uppercase text-[#eee3d1]">
                    {k.permission}
                  </td>
                  <td className="px-4 py-3 font-mono text-[rgba(238,227,209,0.62)]">
                    {k.domainName ?? "all domains"}
                  </td>
                  <td className="px-4 py-3 font-mono text-[rgba(238,227,209,0.58)]">
                    {k.lastUsedAt
                      ? new Date(k.lastUsedAt).toLocaleString()
                      : "never"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(k.id)}
                      className="inline-flex items-center gap-1 border border-[rgba(238,227,209,0.18)] px-2.5 py-1 font-mono text-[10px] font-bold tracking-[0.12em] text-[rgba(238,227,209,0.68)] transition hover:border-[#ce1f1a]/70 hover:bg-[#ce1f1a]/15 hover:text-[#ff867c]"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg border border-[#f85e34]/60 bg-[#0c0c0e] shadow-[0_30px_90px_rgba(0,0,0,0.9)]">
            <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.16)] bg-[#020202] px-5 py-3.5">
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#f85e34]">
                <ShieldAlert className="h-4 w-4" />
                ONE-TIME API KEY REVEAL
              </div>
              <button
                type="button"
                onClick={() => setRevealedToken(null)}
                className="text-[rgba(238,227,209,0.6)] hover:text-[#eee3d1]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <p className="text-sm text-[rgba(238,227,209,0.82)]">
                Copy the key for{" "}
                <span className="font-medium text-[#eee3d1]">
                  {revealedToken.name}
                </span>{" "}
                now. Dispatchr stores only its SHA-256 hash and cannot display
                this token again.
              </p>

              <div className="flex items-center justify-between gap-3 border border-[#f8a351]/45 bg-[#020202] p-3 font-mono text-xs text-[#f8a351]">
                <span className="select-all break-all">
                  {revealedToken.token}
                </span>
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="rect-btn h-8 shrink-0 px-3"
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
                  className="rect-btn rect-btn--cream"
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
