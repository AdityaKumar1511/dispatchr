"use client";

import { Lock, Mail, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "@/components/arrow-icon";
import { VectorGrid } from "@/components/vector-grid";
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
    <main className="relative min-h-screen flex items-center justify-center overflow-hidden p-4 sm:p-8">
      <VectorGrid
        color="rgba(248, 94, 52, 0.2)"
        breaks={3}
        xGap={30}
        interactive
      />

      <div className="relative z-10 w-full max-w-4xl grid lg:grid-cols-12 border border-[rgba(238,227,209,0.2)] bg-[#0c0c0e]/95 shadow-[0_32px_90px_rgba(0,0,0,0.85)] backdrop-blur-md">
        {/* Left Monument Editorial Column */}
        <section className="hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-[rgba(238,227,209,0.16)] bg-[#020202] p-8 relative overflow-hidden">
          <VectorGrid
            color="rgba(238, 227, 209, 0.08)"
            breaks={3}
            xGap={28}
            interactive={false}
          />
          <div className="relative z-10 flex items-center justify-between">
            <span
              className="inline-flex h-9 items-center bg-[#f85e34] px-3 font-display text-lg font-bold text-[#020202]"
              style={{
                clipPath: "polygon(0% 4%, 100% 0%, 96% 96%, 2% 100%)",
              }}
            >
              DP
            </span>
            <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold tracking-[0.14em] text-[#4ade80]">
              <span className="h-2 w-2 rounded-full bg-[#4ade80] pulse-dot" />
              SYSTEM READY
            </span>
          </div>

          <div className="relative z-10 my-10">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f8a351]">
              SELF-HOSTED EMAIL API
            </div>
            <h1 className="mt-3 font-display text-5xl font-bold uppercase leading-[0.92] tracking-[-0.02em] text-[#eee3d1]">
              BRING YOUR OWN{" "}
              <span className="text-[#f85e34]">SES OR SMTP.</span>
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[rgba(238,227,209,0.72)]">
              One <code className="font-mono text-xs text-[#f8a351]">docker compose up</code>.
              Full logs, domain verification, and suppression control that hold
              up under{" "}
              <em className="font-serif italic text-[1.15em] text-[#f8a351]">
                real load
              </em>
              .
            </p>
          </div>

          <div className="relative z-10 border-t border-[rgba(238,227,209,0.16)] pt-4 space-y-2 font-mono text-[10px] tracking-[0.1em]">
            <div className="flex justify-between">
              <span className="text-[rgba(238,227,209,0.52)]">QUEUE</span>
              <span className="text-[#eee3d1]">PG-BOSS / POSTGRES</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[rgba(238,227,209,0.52)]">CONTRACT</span>
              <span className="text-[#eee3d1]">RESEND COMPATIBLE</span>
            </div>
          </div>
        </section>

        {/* Right Auth Form Column */}
        <section className="lg:col-span-7 p-6 sm:p-8">
          <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.16)] pb-4">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#f85e34]">
                OPERATOR AUTH CONSOLE
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-tight text-[#eee3d1]">
                {mode === "signin" ? "Sign In" : "Provision Workspace"}
              </h2>
            </div>
            <span className="font-mono text-[10px] tracking-[0.14em] text-[rgba(238,227,209,0.45)]">
              00 // ACCESS
            </span>
          </div>

          <div className="my-6 grid grid-cols-2 border border-[rgba(238,227,209,0.18)] bg-[#020202] p-1 font-mono text-[10.5px] font-bold tracking-[0.12em]">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`py-2 uppercase transition ${
                mode === "signin"
                  ? "bg-[#f85e34] text-[#020202]"
                  : "text-[rgba(238,227,209,0.65)] hover:text-[#eee3d1]"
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
              className={`py-2 uppercase transition ${
                mode === "signup"
                  ? "bg-[#f85e34] text-[#020202]"
                  : "text-[rgba(238,227,209,0.65)] hover:text-[#eee3d1]"
              }`}
            >
              CREATE WORKSPACE
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.65)]">
                  Operator Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[rgba(238,227,209,0.4)]" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ada Lovelace"
                    className="mv-input w-full py-2.5 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.65)]">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[rgba(238,227,209,0.4)]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@company.com"
                  className="mv-input w-full py-2.5 pl-9 pr-3 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.65)]">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[rgba(238,227,209,0.4)]" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mv-input w-full py-2.5 pl-9 pr-3 font-mono text-sm"
                />
              </div>
            </div>

            {error && (
              <div className="border border-[#ce1f1a]/60 bg-[#ce1f1a]/15 px-3 py-2.5 font-mono text-[11px] text-[#ff9b93]">
                ERR: {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="rect-btn w-full h-11"
            >
              <span>
                {loading
                  ? "AUTHENTICATING..."
                  : mode === "signin"
                    ? "INITIALIZE SESSION"
                    : "PROVISION ACCOUNT & TEAM"}
              </span>
              <ArrowRight size={14} />
            </button>
          </form>

          <p className="mt-5 border-t border-[rgba(238,227,209,0.12)] pt-4 font-mono text-[10px] leading-relaxed text-[rgba(238,227,209,0.52)]">
            {mode === "signup"
              ? "Signing up automatically provisions a dedicated workspace team for your domains, API keys, and logs."
              : "Self-hosted control plane secured with Better Auth."}
          </p>
        </section>
      </div>
    </main>
  );
}
