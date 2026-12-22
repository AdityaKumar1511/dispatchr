import Link from "next/link";
import { GITHUB_URL, SITE } from "@/lib/site";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border)] px-6 py-10 sm:py-12">
      <div className="container-page flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[rgba(255,255,255,0.14)] bg-[rgba(255,255,255,0.04)] font-mono text-[11px] font-semibold text-[var(--text)]">
            D
          </span>
          <div>
            <div className="text-[14px] font-medium text-[var(--text)]">{SITE.name}</div>
            <div className="text-[13px] text-[var(--text-muted)]">Open-source email infrastructure.</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[14px] text-[var(--text-muted)]">
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="transition-colors hover:text-[var(--text)]">
            GitHub
          </a>
          <Link href="/docs" className="transition-colors hover:text-[var(--text)]">
            Docs
          </Link>
          <a href={`${GITHUB_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer" className="transition-colors hover:text-[var(--text)]">
            License (MIT)
          </a>
        </div>
      </div>
      <div className="container-page mt-8 border-t border-[var(--border)] pt-6 text-[13px] text-[#71717a]">
        Not affiliated with Resend.
      </div>
    </footer>
  );
}
