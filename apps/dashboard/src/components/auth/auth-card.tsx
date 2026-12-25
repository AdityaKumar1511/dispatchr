"use client";

import { CheckCircle2, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { BrandMark } from "@/components/landing/navbar";

type Mode = "signin" | "signup" | "forgot" | "verify";

export function AuthCard({
  initialMode,
  requireEmailVerification = false,
  disableSignUp = false,
}: {
  initialMode: "signin" | "signup";
  requireEmailVerification?: boolean;
  disableSignUp?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(
    initialMode === "signup" && disableSignUp ? "signin" : initialMode,
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (mode === "signin") {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (res.error) {
          const msg = res.error.message || "Invalid email or password.";
          if (
            res.error.status === 403 ||
            msg.toLowerCase().includes("verify") ||
            msg.toLowerCase().includes("not verified")
          ) {
            setMode("verify");
            setInfo("Your email isn't verified yet. We sent a fresh link to your inbox.");
            return;
          }
          setError(msg);
          return;
        }
        router.push("/dashboard");
        router.refresh();
        return;
      }

      if (mode === "signup") {
        const res = await authClient.signUp.email({
          name: name.trim() || email.split("@")[0] || "Operator",
          email: email.trim(),
          password,
          callbackURL: "/dashboard",
        });
        if (res.error) {
          setError(res.error.message || "Could not create account.");
          return;
        }

        if (requireEmailVerification) {
          setMode("verify");
          setInfo("We sent a verification link to your email address. Click it to activate your workspace.");
          return;
        }

        router.push("/dashboard");
        router.refresh();
        return;
      }

      if (mode === "forgot") {
        const res = await authClient.requestPasswordReset({
          email: email.trim(),
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (res.error) {
          setError(res.error.message || "Could not send password reset email.");
          return;
        }
        setInfo("If an account exists for that email, a password reset link has been sent.");
        return;
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication request failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: "/dashboard",
      });
      if (res.error) {
        setError(res.error.message || "Could not resend verification email.");
        return;
      }
      setInfo("Verification email resent. Check your inbox (and spam folder).");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to resend verification email.",
      );
    } finally {
      setLoading(false);
    }
  }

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

        <div className="surface-card p-6">
          {mode === "verify" ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(44,94,246,0.10)] text-[#2752e7]">
                <MailCheck className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-[20px] font-bold tracking-[-0.025em] text-[#0f141c]">
                  Check your inbox
                </h1>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#667080]">
                  We sent a verification link to{" "}
                  <span className="font-medium text-[#0f141c]">{email || "your email"}</span>.
                  Open it to verify your account and enter your workspace.
                </p>
              </div>

              {info ? (
                <div className="flex items-start gap-2 rounded-[10px] border border-[rgba(29,122,86,0.25)] bg-[rgba(31,157,108,0.10)] px-3 py-2 text-left text-[12px] text-[#1d7a56]">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{info}</span>
                </div>
              ) : null}

              {error ? (
                <div className="rounded-[10px] border border-[rgba(209,67,67,0.25)] bg-[rgba(209,67,67,0.08)] px-3 py-2 text-left text-[12px] text-[#a12d2d]">
                  {error}
                </div>
              ) : null}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={loading || !email.trim()}
                  onClick={() => void handleResendVerification()}
                  className="ui-btn-primary h-9 w-full text-[13px]"
                >
                  {loading ? "Sending..." : "Resend verification email"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError(null);
                    setInfo(null);
                  }}
                  className="ui-btn-secondary h-9 w-full text-[13px]"
                >
                  Back to sign in
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-4">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
                  {mode === "signin"
                    ? "Welcome back"
                    : mode === "signup"
                      ? "Get started"
                      : "Password recovery"}
                </p>
                <h1 className="mt-1 text-[20px] font-bold tracking-[-0.025em] text-[#0f141c]">
                  {mode === "signin"
                    ? "Sign in to Dispatchr"
                    : mode === "signup"
                      ? "Create your workspace"
                      : "Reset your password"}
                </h1>
                <p className="mt-1 text-[12.5px] text-[#667080]">
                  {mode === "signin"
                    ? "Enter your credentials to open the dashboard."
                    : mode === "signup"
                      ? requireEmailVerification
                        ? "We'll send a verification link to confirm your real email."
                        : "Create an account for your self-hosted workspace."
                      : "Enter your account email and we'll send a reset link."}
                </p>
              </div>

              {mode !== "forgot" && !disableSignUp ? (
                <div className="mb-4 grid grid-cols-2 gap-1 rounded-full border border-[#eaedf1] bg-[#f4f6f9] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                      setInfo(null);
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
                      setInfo(null);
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
              ) : null}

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

                {mode !== "forgot" && (
                  <div>
                    <div className="mb-[5px] flex items-center justify-between">
                      <label htmlFor="password" className="ui-label mb-0">
                        Password
                      </label>
                      {mode === "signin" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setMode("forgot");
                            setError(null);
                            setInfo(null);
                          }}
                          className="text-[11.5px] font-medium text-[#2752e7] hover:underline"
                        >
                          Forgot password?
                        </button>
                      ) : null}
                    </div>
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
                )}

                {info ? (
                  <div className="rounded-[10px] border border-[rgba(29,122,86,0.25)] bg-[rgba(31,157,108,0.10)] px-3 py-2 text-[12px] text-[#1d7a56]">
                    {info}
                  </div>
                ) : null}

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
                      : mode === "signup"
                        ? "Create workspace"
                        : "Send reset link"}
                </button>

                {mode === "forgot" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                      setInfo(null);
                    }}
                    className="ui-btn-secondary h-9 w-full text-[13px]"
                  >
                    Back to sign in
                  </button>
                ) : null}
              </form>
            </>
          )}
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
