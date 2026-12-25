import Link from "next/link";
import { GITHUB_URL, SITE } from "@/lib/site";
import { BrandMark } from "./navbar";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border)] bg-white px-5 py-6">
      <div className="container-page flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <BrandMark />
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-[13.5px] font-bold tracking-[-0.02em] text-[var(--text)]">{SITE.name.toLowerCase()}</span>
            <span className="text-[11.5px] text-[var(--text-muted)]">Open-source email infrastructure · Not affiliated with Resend.</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-medium text-[var(--text-muted)]">
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="transition-colors hover:text-[var(--text)]">
            GitHub
          </a>
          <Link href="/docs" className="transition-colors hover:text-[var(--text)]">
            Docs
          </Link>
          <a href={`${GITHUB_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer" className="transition-colors hover:text-[var(--text)]">
            MIT License
          </a>
        </div>
      </div>
    </footer>
  );
}
