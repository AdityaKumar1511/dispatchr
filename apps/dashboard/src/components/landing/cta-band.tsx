import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GITHUB_URL } from "@/lib/site";

export function CtaBand({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <section className="section-pad bg-[#fafbfc]">
      <div className="container-page">
        <div
          className="reveal relative overflow-hidden rounded-[24px] border border-[#e5e8ee] bg-white px-6 py-11 text-center shadow-[0_14px_40px_rgba(15,20,28,0.05)] sm:px-10 sm:py-12"
          data-reveal
        >
          <div className="mb-3 flex items-center justify-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#c96f4b]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#e3ddd2]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#2752e7]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#a8be8c]" />
          </div>
          <h2 className="mx-auto max-w-[520px] text-[28px] font-bold leading-[1.1] tracking-[-0.035em] text-[#0f141c] sm:text-[34px]">
            Send your first email in 5 minutes.
          </h2>
          <p className="mx-auto mt-2.5 max-w-[460px] text-[13.5px] leading-[1.55] text-[#667080]">
            Self-host Dispatchr, sign in with GitHub or Google, connect your own
            SMTP relay, and ship with an API you already know.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <Link href={isLoggedIn ? "/dashboard" : "/signup"} className="btn-primary w-full sm:w-auto">
              {isLoggedIn ? "Open dashboard" : "Get started free"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="btn-secondary w-full sm:w-auto">
              View on GitHub
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
