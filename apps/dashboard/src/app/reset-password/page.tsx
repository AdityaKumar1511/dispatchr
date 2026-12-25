"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { BrandMark } from "@/components/landing/navbar";
import { authClient } from "@/lib/auth-client";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const urlError = params.get("error");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError ? "This password reset link is invalid or has expired." : null,
  );
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError("Missing reset token. Request a new password reset link.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (res.error) {
        setError(res.error.message || "Could not reset password.");
        return;
      }
      setDone(true);
      setTimeout(() => router.push("/login"), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="surface-card p-6">
      {done ? (
        <div className="space-y-3 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(31,157,108,0.12)] text-[#1d7a56]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <h1 className="text-[20px] font-bold tracking-[-0.025em] text-[#0f141c]">
            Password updated
          </h1>
          <p className="text-[12.5px] text-[#667080]">
            Redirecting you to sign in...
          </p>
        </div>
      ) : (
        <>
          <div className="mb-4">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
              Password recovery
            </p>
            <h1 className="mt-1 text-[20px] font-bold tracking-[-0.025em] text-[#0f141c]">
              Choose a new password
            </h1>
            <p className="mt-1 text-[12.5px] text-[#667080]">
              Enter a new password of at least 8 characters.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="new-password" className="ui-label">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="ui-input"
                autoComplete="new-password"
              />
            </div>

            <div>
              <label htmlFor="confirm-password" className="ui-label">
                Confirm password
              </label>
              <input
                id="confirm-password"
                type="password"
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repeat new password"
                className="ui-input"
                autoComplete="new-password"
              />
            </div>

            {error ? (
              <div className="rounded-[10px] border border-[rgba(209,67,67,0.25)] bg-[rgba(209,67,67,0.08)] px-3 py-2 text-[12px] text-[#a12d2d]">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading || !token}
              className="ui-btn-primary h-9 w-full text-[13px]"
            >
              {loading ? "Updating..." : "Update password"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f7f9] px-5 py-8">
      <div className="w-full max-w-[390px]">
        <div className="mb-5 text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <BrandMark />
            <span className="text-[17px] font-bold tracking-[-0.03em] text-[#0f141c]">
              dispatchr
            </span>
          </Link>
        </div>

        <Suspense
          fallback={
            <div className="surface-card p-6 text-center text-[12.5px] text-[#667080]">
              Loading...
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>

        <p className="mt-4 text-center text-[12px] text-[#667080]">
          <Link href="/login" className="transition-colors hover:text-[#0f141c]">
            ← Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
