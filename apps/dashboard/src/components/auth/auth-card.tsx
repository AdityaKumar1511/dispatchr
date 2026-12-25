"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { BrandMark } from "@/components/landing/navbar";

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
    <main className="flex min-h-screen items-center justify-center bg-[#f6f7f9] px-5 py-8">
      <div className="w-full max-w-[380px]">
        <div className="mb-5 text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <BrandMark />
            <span className="text-[17px] font-bold tracking-[-0.03em] text-[#0f141c]">
              dispatchr
            </span>
          </Link>
        </div>

        <div className="surface-card p-6">
          <div className="mb-4">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
              {mode === "signin" ? "Welcome back" : "Get started"}
            </p>
            <h1 className="mt-1 text-[20px] font-bold tracking-[-0.025em] text-[#0f141c]">
              {mode === "signin" ? "Sign in to Dispatchr" : "Create your workspace"}
            </h1>
            <p className="mt-1 text-[12.5px] text-[#667080]">
              {mode === "signin"
                ? "Enter your credentials to open the dashboard."
                : "Create an account for your self-hosted workspace."}
            </p>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-1 rounded-full border border-[#eaedf1] bg-[#f4f6f9] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-full px-2.5 py-1.5 text-[12.5px] font-medium transition-all ${
                mode === "signin"
                  ? "bg-white text-[#0f141c] shadow-sm"
                  : "text-[#667080] hover:text-[#0f141c]"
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
              className={`rounded-full px-2.5 py-1.5 text-[12.5px] font-medium transition-all ${
                mode === "signup"
                  ? "bg-white text-[#0f141c] shadow-sm"
                  : "text-[#667080] hover:text-[#0f141c]"
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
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
              <div className="rounded-[10px] border border-[rgba(209,67,67,0.25)] bg-[rgba(209,67,67,0.08)] px-3 py-2 text-[12px] text-[#a12d2d]">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="ui-btn-primary h-9 w-full text-[13px]">
              {loading
                ? "Please wait..."
                : mode === "signin"
                  ? "Sign in"
                  : "Create workspace"}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-[12px] text-[#667080]">
          <Link href="/" className="transition-colors hover:text-[#0f141c]">
            ← Back to home
          </Link>
        </p>
      </div>
    </main>
  );
}
