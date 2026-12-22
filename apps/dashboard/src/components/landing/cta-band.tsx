import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GITHUB_URL } from "@/lib/site";

export function CtaBand({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <section className="section-pad pt-8">
      <div className="container-page">
        <div className="reveal relative overflow-hidden rounded-[28px] border border-[rgba(255,255,255,0.10)] bg-[rgba(12,12,16,0.7)] px-6 py-16 text-center sm:px-10 sm:py-20" data-reveal>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[260px] bg-[radial-gradient(ellipse_60%_80%_at_50%_0%,rgba(124,58,237,0.28),rgba(59,130,246,0.10)_45%,transparent_75%)]" />
          <div className="relative">
            <p className="section-kicker justify-center">Ready when you are</p>
            <h2 className="mx-auto max-w-[760px] text-[36px] font-bold leading-[1.1] tracking-[-0.03em] text-[var(--text)] sm:text-[52px]">
              Send your first email in 5 minutes.
            </h2>
            <p className="mx-auto mt-5 max-w-[560px] text-[18px] leading-7 text-[var(--text-muted)]">
              Self-host Dispatchr, plug in your provider, and ship with an API you
              already know.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link href={isLoggedIn ? "/dashboard" : "/signup"} className="btn-primary w-full sm:w-auto">
                {isLoggedIn ? "Open dashboard" : "Get started"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="btn-secondary w-full sm:w-auto">
                View on GitHub
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
