"use client";

import { ArrowRight, Lock, Mail, Terminal, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === "signin") {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || "Invalid email or password.");
          return;
        }
      } else {
        const res = await authClient.signUp.email({
          name: name.trim() || email.split("@")[0] || "Operator",
          email: email.trim(),
          password,
        });
        if (res.error) {
          setError(res.error.message || "Could not create account.");
          return;
        }
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication request failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-md rounded-lg border border-white/[0.1] bg-[#0b0e14]/95 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded border border-emerald-400/35 bg-emerald-500/10 text-emerald-300">
              <Terminal className="h-4 w-4" />
            </span>
            <div>
              <div className="font-mono text-xs font-semibold tracking-[0.16em] text-white">
                DISPATCHR
              </div>
              <div className="font-mono text-[10px] tracking-[0.12em] text-slate-400">
                OPERATOR AUTH CONSOLE
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            READY
          </span>
        </div>

        <div className="p-6">
          <div className="mb-6 grid grid-cols-2 rounded border border-white/[0.08] bg-[#06070a] p-1 font-mono text-xs">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded py-1.5 tracking-wider transition ${
                mode === "signin"
                  ? "bg-emerald-500/15 text-emerald-200 border border-emerald-400/30"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              SIGN IN
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded py-1.5 tracking-wider transition ${
                mode === "signup"
                  ? "bg-emerald-500/15 text-emerald-200 border border-emerald-400/30"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              CREATE WORKSPACE
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
                  Operator Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ada Lovelace"
                    className="w-full rounded border border-white/[0.1] bg-[#06070a] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@company.com"
                  className="w-full rounded border border-white/[0.1] bg-[#06070a] py-2 pl-9 pr-3 font-mono text-sm text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded border border-white/[0.1] bg-[#06070a] py-2 pl-9 pr-3 font-mono text-sm text-white placeholder:text-slate-600 focus:border-emerald-400/50 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded border border-red-400/35 bg-red-500/10 px-3 py-2 font-mono text-xs text-red-200">
                ERR: {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded border border-emerald-400/45 bg-emerald-500/15 px-4 py-2.5 font-mono text-xs font-medium tracking-[0.12em] text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
            >
              {loading
                ? "AUTHENTICATING..."
                : mode === "signin"
                  ? "INITIALIZE SESSION"
                  : "PROVISION ACCOUNT & TEAM"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          <p className="mt-5 border-t border-white/[0.06] pt-4 font-mono text-[11px] leading-relaxed text-slate-500">
            {mode === "signup"
              ? "Signing up automatically provisions a dedicated workspace team for your domains, keys, and logs."
              : "Self-hosted control plane secured with Better Auth."}
          </p>
        </div>
      </div>
    </main>
  );
}
