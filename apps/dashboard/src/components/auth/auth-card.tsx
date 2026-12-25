"use client";

import { CheckCircle2, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { BrandMark } from "@/components/landing/navbar";

type Mode = "signin" | "signup" | "forgot" | "verify";

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function AuthCard({
  initialMode,
  requireEmailVerification = false,
  disableSignUp = false,
  githubEnabled = false,
  googleEnabled = false,
  emailPasswordEnabled = true,
}: {
  initialMode: "signin" | "signup";
  requireEmailVerification?: boolean;
  disableSignUp?: boolean;
  githubEnabled?: boolean;
  googleEnabled?: boolean;
  emailPasswordEnabled?: boolean;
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
  const [socialLoading, setSocialLoading] = useState<"github" | "google" | null>(null);

  const hasSocial = githubEnabled || googleEnabled;

  async function handleSocialSignIn(provider: "github" | "google") {
    setError(null);
    setInfo(null);
    setSocialLoading(provider);
    try {
      const res = await authClient.signIn.social({
        provider,
        callbackURL: "/dashboard",
      });
      if (res?.error) {
        setError(res.error.message || `Could not sign in with ${provider}.`);
        setSocialLoading(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Could not sign in with ${provider}.`,
      );
      setSocialLoading(null);
    }
  }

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
                  {!emailPasswordEnabled && hasSocial
                    ? "Continue with your verified developer account."
                    : mode === "signin"
                      ? "Enter your credentials to open the dashboard."
                      : mode === "signup"
                        ? requireEmailVerification
                          ? "We'll send a verification link to confirm your real email."
                          : "Create an account for your self-hosted workspace."
                        : "Enter your account email and we'll send a reset link."}
                </p>
              </div>

              {hasSocial && mode !== "forgot" ? (
                <div className="space-y-2">
                  {githubEnabled ? (
                    <button
                      type="button"
                      disabled={socialLoading !== null || loading}
                      onClick={() => void handleSocialSignIn("github")}
                      className="ui-btn-primary h-9 w-full text-[13px]"
                    >
                      <GitHubIcon />
                      {socialLoading === "github"
                        ? "Redirecting..."
                        : "Continue with GitHub"}
                    </button>
                  ) : null}
                  {googleEnabled ? (
                    <button
                      type="button"
                      disabled={socialLoading !== null || loading}
                      onClick={() => void handleSocialSignIn("google")}
                      className="ui-btn-secondary h-9 w-full text-[13px]"
                    >
                      <GoogleIcon />
                      {socialLoading === "google"
                        ? "Redirecting..."
                        : "Continue with Google"}
                    </button>
                  ) : null}
                </div>
              ) : null}

              {hasSocial && emailPasswordEnabled && mode !== "forgot" ? (
                <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-[0.08em] text-[#8c95a4]">
                  <span className="h-px flex-1 bg-[#eaedf1]" />
                  <span>or</span>
                  <span className="h-px flex-1 bg-[#eaedf1]" />
                </div>
              ) : null}

              {emailPasswordEnabled ? (
                <>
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

                    <button
                      type="submit"
                      disabled={loading || socialLoading !== null}
                      className={`${hasSocial ? "ui-btn-secondary" : "ui-btn-primary"} h-9 w-full text-[13px]`}
                    >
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
              ) : error ? (
                <div className="mt-3 rounded-[10px] border border-[rgba(209,67,67,0.25)] bg-[rgba(209,67,67,0.08)] px-3 py-2 text-[12px] text-[#a12d2d]">
                  {error}
                </div>
              ) : !hasSocial ? (
                <div className="rounded-[10px] border border-[rgba(209,67,67,0.25)] bg-[rgba(209,67,67,0.08)] px-3 py-2 text-[12px] text-[#a12d2d]">
                  No sign-in provider configured. Set GitHub/Google OAuth keys or ENABLE_EMAIL_PASSWORD_AUTH=true.
                </div>
              ) : null}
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
