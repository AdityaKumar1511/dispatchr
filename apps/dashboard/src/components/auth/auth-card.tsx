"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

type Mode = "signin" | "signup";

export function AuthCard({ initialMode }: { initialMode: Mode }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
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

      router.push("/dashboard");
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
    <main className="relative flex min-h-screen items-center justify-center px-6 py-16">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_55%_60%_at_50%_0%,rgba(124,58,237,0.20),rgba(59,130,246,0.08)_40%,transparent_75%)]" />
      <div className="relative w-full max-w-[440px]">
        <div className="mb-10 text-center">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--border-hover)] bg-[var(--surface)] font-mono text-[13px] font-semibold text-[var(--text)]">
              D
            </span>
            <span className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text)]">
              Dispatchr
            </span>
          </Link>
        </div>

        <div className="surface-card p-8 sm:p-10">
          <div className="mb-8">
            <p className="mb-3 text-[12px] font-medium uppercase tracking-[0.12em] text-[#b7a6ff]">
              {mode === "signin" ? "Welcome back" : "Get started"}
            </p>
            <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[var(--text)]">
              {mode === "signin" ? "Sign in to Dispatchr" : "Create your workspace"}
            </h1>
            <p className="mt-3 text-[15px] leading-7 text-[var(--text-muted)]">
              {mode === "signin"
                ? "Enter your credentials to access the dashboard."
                : "Create an account to set up your self-hosted workspace."}
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-1 rounded-[12px] border border-[var(--border)] bg-[rgba(255,255,255,0.03)] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-[9px] px-3 py-2.5 text-[14px] font-medium transition-colors ${
                mode === "signin"
                  ? "bg-[var(--surface-hover)] text-[var(--text)] shadow-[inset_0_0_0_1px_var(--border)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`rounded-[9px] px-3 py-2.5 text-[14px] font-medium transition-colors ${
                mode === "signup"
                  ? "bg-[var(--surface-hover)] text-[var(--text)] shadow-[inset_0_0_0_1px_var(--border)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === "signup" && (
              <div>
                <label htmlFor="name" className="ui-label">
                  Name
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="ui-input"
                  autoComplete="name"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="ui-label">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="ui-input"
                autoComplete="email"
              />
            </div>

            <div>
              <label htmlFor="password" className="ui-label">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="ui-input"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
              />
            </div>

            {error && (
              <div className="rounded-[10px] border border-[rgba(224,98,98,0.28)] bg-[rgba(224,98,98,0.08)] px-4 py-3 text-[14px] text-[#f0a0a0]">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="ui-btn-primary h-11 w-full rounded-[10px] text-[15px]">
              {loading
                ? "Please wait..."
                : mode === "signin"
                  ? "Sign in"
                  : "Create workspace"}
            </button>
          </form>

          <p className="mt-6 text-[13px] leading-6 text-[var(--text-muted)]">
            {mode === "signup"
              ? "A workspace will be created for your domains, API keys, and logs."
              : "Self-hosted email infrastructure for your applications."}
          </p>
        </div>

        <p className="mt-8 text-center text-[13px] text-[var(--text-muted)]">
          <Link href="/" className="transition-colors hover:text-[var(--text)]">
            ← Back to home
          </Link>
        </p>
      </div>
    </main>
  );
}
