"use client";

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
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--border-hover)] bg-[var(--panel)] font-mono text-[11px] font-semibold text-[var(--text)]">
            D
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text)]">Dispatchr</span>
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-6">
          <div className="mb-6">
            <h1 className="text-[18px] font-semibold tracking-[-0.01em] text-[var(--text)]">
              {mode === "signin" ? "Sign in to Dispatchr" : "Create your workspace"}
            </h1>
            <p className="mt-1.5 text-[13px] text-[var(--text-muted)]">
              {mode === "signin"
                ? "Enter your credentials to access the dashboard."
                : "Create an account to set up your self-hosted workspace."}
            </p>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
            <button
              type="button"
              onClick={() => { setMode("signin"); setError(null); }}
              className={`rounded-[4px] px-3 py-1.5 text-[13px] font-medium transition-colors ${
                mode === "signin"
                  ? "bg-[var(--panel)] text-[var(--text)] shadow-[inset_0_0_0_1px_var(--border)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => { setMode("signup"); setError(null); }}
              className={`rounded-[4px] px-3 py-1.5 text-[13px] font-medium transition-colors ${
                mode === "signup"
                  ? "bg-[var(--panel)] text-[var(--text)] shadow-[inset_0_0_0_1px_var(--border)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label htmlFor="name" className="ui-label">Name</label>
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
              <label htmlFor="email" className="ui-label">Email</label>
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
              <label htmlFor="password" className="ui-label">Password</label>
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
              <div className="rounded-md border border-[rgba(224,98,98,0.28)] bg-[rgba(224,98,98,0.08)] px-3 py-2 text-[13px] text-[#f0a0a0]">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="ui-btn-primary w-full">
              {loading
                ? "Please wait..."
                : mode === "signin"
                  ? "Sign in"
                  : "Create workspace"}
            </button>
          </form>

          <p className="mt-5 text-[12px] leading-relaxed text-[var(--text-muted)]">
            {mode === "signup"
              ? "A workspace will be created for your domains, API keys, and logs."
              : "Self-hosted email infrastructure for your applications."}
          </p>
        </div>
      </div>
    </main>
  );
}
