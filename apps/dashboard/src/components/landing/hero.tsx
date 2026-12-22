"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GITHUB_URL } from "@/lib/site";

const COMMAND = `curl -X POST http://localhost:3001/emails \\
  -H "Authorization: Bearer re_your_api_key" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: hello-dispatchr-001" \\
  -d '{
    "from": "Dispatchr <hello@example.com>",
    "to": ["you@example.com"],
    "subject": "Hello from Dispatchr",
    "html": "<p>It works.</p>"
  }'`;

const RESPONSE = `{
  "id": "eml_9f3a1c2d",
  "status": "queued"
}`;

export function Hero({ isLoggedIn }: { isLoggedIn: boolean }) {
  const [typed, setTyped] = useState("");
  const [done, setDone] = useState(false);
  const [showResponse, setShowResponse] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setTyped(COMMAND);
      setDone(true);
      setShowResponse(true);
      return;
    }
    let i = 0;
    const id = window.setInterval(() => {
      i += 2;
      setTyped(COMMAND.slice(0, i));
      if (i >= COMMAND.length) {
        window.clearInterval(id);
        setDone(true);
        window.setTimeout(() => setShowResponse(true), 350);
      }
    }, 14);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section className="relative overflow-hidden px-6 pb-20 pt-32 sm:pt-40 lg:pb-28 lg:pt-44">
      <div className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.24),rgba(59,130,246,0.10)_35%,transparent_70%)] blur-3xl" />
      <div className="container-page relative">
        <div className="mx-auto max-w-[920px] text-center">
          <div className="reveal inline-flex items-center gap-2 rounded-full border border-[rgba(255,255,255,0.12)] bg-[rgba(255,255,255,0.04)] px-4 py-2 text-[13px] text-[#d4d4d8] backdrop-blur-sm" data-reveal>
            <span className="h-1.5 w-1.5 rounded-full bg-[#a78bfa]" />
            Open source · Resend-compatible
          </div>

          <h1
            className="reveal mt-8 text-balance text-[44px] font-bold leading-[1.04] tracking-[-0.035em] text-[var(--text)] sm:text-[60px] lg:text-[80px]"
            data-reveal
            style={{ transitionDelay: "60ms" }}
          >
            Email infrastructure{" "}
            <span className="bg-[linear-gradient(135deg,#c4b5fd_0%,#93c5fd_100%)] bg-clip-text text-transparent">
              you own.
            </span>
          </h1>

          <p
            className="reveal mx-auto mt-7 max-w-[680px] text-pretty text-[18px] leading-[1.75] text-[var(--text-muted)] sm:text-[20px]"
            data-reveal
            style={{ transitionDelay: "120ms" }}
          >
            A self-hostable, Resend-compatible email API. Bring your own SMTP or
            SES. One docker compose up.
          </p>

          <div
            className="reveal mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row"
            data-reveal
            style={{ transitionDelay: "180ms" }}
          >
            <Link href={isLoggedIn ? "/dashboard" : "/signup"} className="btn-primary w-full sm:w-auto">
              {isLoggedIn ? "Open dashboard" : "Get started"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="btn-secondary w-full sm:w-auto">
              View on GitHub
            </a>
          </div>

          <p className="reveal mt-5 text-[13px] text-[#71717a]" data-reveal style={{ transitionDelay: "220ms" }}>
            MIT licensed. Self-hosted. No per-email SaaS lock-in.
          </p>
        </div>

        <div className="reveal mx-auto mt-16 max-w-[860px]" data-reveal style={{ transitionDelay: "260ms" }}>
          <div className="surface-card overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] bg-[rgba(255,255,255,0.02)] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
                <span className="ml-3 font-mono text-[12px] text-[var(--text-muted)]">send-email.sh</span>
              </div>
              <span className="rounded-full border border-[rgba(124,58,237,0.25)] bg-[rgba(124,58,237,0.10)] px-2.5 py-1 font-mono text-[11px] text-[#c4b5fd]">
                POST /emails
              </span>
            </div>
            <div className="grid gap-0 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
              <div className="min-w-0 border-b border-[var(--border)] p-5 lg:border-b-0 lg:border-r">
                <div className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7c3aed]" />
                  Request
                </div>
                <pre className="overflow-x-auto font-mono text-[12px] leading-7 text-[#d4d4d8] sm:text-[13px]">
                  <code>
                    {typed}
                    {!done && <span className="inline-block h-4 w-[7px] translate-y-[2px] animate-pulse bg-[#a78bfa]" />}
                  </code>
                </pre>
              </div>
              <div className="min-w-0 p-5">
                <div className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  <span className={`h-1.5 w-1.5 rounded-full ${showResponse ? "bg-[var(--success)]" : "bg-[#3f3f46]"}`} />
                  Response
                </div>
                <div className={`transition-all duration-500 ${showResponse ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}>
                  <pre className="overflow-x-auto font-mono text-[12px] leading-7 text-[#a7f3d0] sm:text-[13px]">
                    <code>{RESPONSE}</code>
                  </pre>
                  <p className="mt-4 text-[12px] leading-6 text-[var(--text-muted)]">
                    Accepted instantly. Delivered by the worker.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
