"use client";

import { CheckCircle2, PlugZap, Save, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface SmtpData {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  hasPassword: boolean;
  fromEmail: string | null;
  verifiedAt: string | null;
  lastError: string | null;
}

export function SmtpSettingsCard() {
  const [host, setHost] = useState("");
  const [port, setPort] = useState("587");
  const [secure, setSecure] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fromEmail, setFromEmail] = useState("");

  const [saved, setSaved] = useState<SmtpData | null>(null);
  const [allowGlobalFallback, setAllowGlobalFallback] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/smtp", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        allowGlobalFallback: boolean;
        data: SmtpData | null;
      };
      setAllowGlobalFallback(json.allowGlobalFallback);
      setSaved(json.data);
      if (json.data) {
        setHost(json.data.host);
        setPort(String(json.data.port));
        setSecure(json.data.secure);
        setUsername(json.data.username);
        setFromEmail(json.data.fromEmail ?? "");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch("/api/dashboard/smtp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host: host.trim(),
          port: Number(port),
          secure,
          username: username.trim(),
          password,
          fromEmail: fromEmail.trim() || null,
        }),
      });
      const json = (await res.json()) as { data?: SmtpData; error?: string };
      if (!res.ok || !json.data) {
        setBanner({ kind: "err", text: json.error || `Save failed (HTTP ${res.status})` });
        return;
      }
      setSaved(json.data);
      setPassword("");
      setBanner({ kind: "ok", text: "SMTP relay saved securely (encrypted with AES-256-GCM)." });
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setBanner(null);
    try {
      const res = await fetch("/api/dashboard/smtp/test", { method: "POST" });
      const json = (await res.json()) as { ok?: boolean; verifiedAt?: string; error?: string };
      if (!res.ok || !json.ok) {
        setBanner({ kind: "err", text: json.error || "Connection test failed." });
        await load();
        return;
      }
      setBanner({ kind: "ok", text: "SMTP connection verified successfully." });
      await load();
    } finally {
      setTesting(false);
    }
  }

  async function handleRemove() {
    setRemoving(true);
    setBanner(null);
    try {
      const res = await fetch("/api/dashboard/smtp", { method: "DELETE" });
      if (res.ok) {
        setSaved(null);
        setHost("");
        setPort("587");
        setSecure(false);
        setUsername("");
        setPassword("");
        setFromEmail("");
        setBanner({ kind: "ok", text: "Custom SMTP relay removed." });
      }
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section className="surface-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3">
        <div>
          <h2 className="text-[12.5px] font-semibold text-[var(--text)]">Workspace SMTP relay (BYO-SMTP)</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            Connect your own SMTP server (Brevo, Resend, Mailgun, Postmark, Gmail). Passwords are encrypted at rest.
          </p>
        </div>
        {saved?.verifiedAt ? (
          <span className="ui-badge-mint">
            <CheckCircle2 className="h-3 w-3" /> Verified
          </span>
        ) : saved ? (
          <span className="rounded-full border border-[rgba(196,132,29,0.28)] bg-[rgba(196,132,29,0.12)] px-2 py-0.5 text-[10.5px] font-medium text-[#7d500d]">
            Saved · Unverified
          </span>
        ) : (
          <span className="rounded-full bg-[var(--panel)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--text-muted)]">
            {allowGlobalFallback ? "Using server default" : "Not configured"}
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-3.5 p-5">
        {loading ? (
          <p className="text-[12px] text-[var(--text-muted)]">Loading SMTP configuration...</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
              <div>
                <label htmlFor="smtp-host" className="ui-label">SMTP host</label>
                <input
                  id="smtp-host"
                  type="text"
                  required
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="smtp-relay.brevo.com"
                  className="ui-input font-mono text-[12px]"
                />
              </div>
              <div>
                <label htmlFor="smtp-port" className="ui-label">Port</label>
                <input
                  id="smtp-port"
                  type="number"
                  min={1}
                  max={65535}
                  required
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  className="ui-input font-mono text-[12px]"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="smtp-user" className="ui-label">Username</label>
                <input
                  id="smtp-user"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Optional for local relays"
                  className="ui-input font-mono text-[12px]"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="smtp-pass" className="ui-label">
                  Password {saved?.hasPassword ? <span className="text-[var(--text-faint)]">(saved — leave blank to keep)</span> : null}
                </label>
                <input
                  id="smtp-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={saved?.hasPassword ? "••••••••••••" : "SMTP password or API key"}
                  className="ui-input font-mono text-[12px]"
                  autoComplete="new-password"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <div>
                <label htmlFor="smtp-from" className="ui-label">Default sender email (optional)</label>
                <input
                  id="smtp-from"
                  type="email"
                  value={fromEmail}
                  onChange={(e) => setFromEmail(e.target.value)}
                  placeholder="hello@yourdomain.com"
                  className="ui-input font-mono text-[12px]"
                />
              </div>
              <label className="flex h-[34px] cursor-pointer items-center gap-2 rounded-[9px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-[12px] text-[var(--text-soft)]">
                <input
                  type="checkbox"
                  checked={secure}
                  onChange={(e) => setSecure(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#2752e7]"
                />
                Implicit TLS (port 465)
              </label>
            </div>

            {saved?.lastError && !banner ? (
              <div className="rounded-[9px] border border-[rgba(209,67,67,0.25)] bg-[rgba(209,67,67,0.08)] px-3 py-2 text-[12px] text-[#8e2828]">
                Last test error: {saved.lastError}
              </div>
            ) : null}

            {banner ? (
              <div
                className={`rounded-[9px] border px-3 py-2 text-[12px] ${
                  banner.kind === "ok"
                    ? "border-[rgba(29,122,86,0.25)] bg-[rgba(31,157,108,0.10)] text-[#1d7a56]"
                    : "border-[rgba(209,67,67,0.25)] bg-[rgba(209,67,67,0.08)] text-[#8e2828]"
                }`}
              >
                {banner.text}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button type="submit" disabled={saving} className="ui-btn-primary">
                <Save className="h-3.5 w-3.5" />
                {saving ? "Saving..." : "Save SMTP"}
              </button>
              {saved ? (
                <>
                  <button type="button" onClick={handleTest} disabled={testing} className="ui-btn-secondary">
                    <PlugZap className="h-3.5 w-3.5" />
                    {testing ? "Testing..." : "Test connection"}
                  </button>
                  <button type="button" onClick={handleRemove} disabled={removing} className="ui-btn-danger ml-auto">
                    <Trash2 className="h-3.5 w-3.5" />
                    {removing ? "Removing..." : "Remove"}
                  </button>
                </>
              ) : null}
            </div>
          </>
        )}
      </form>
    </section>
  );
}
