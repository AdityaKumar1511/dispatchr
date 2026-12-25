"use client";

import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { useState } from "react";
import { GITHUB_URL, SITE } from "@/lib/site";

export function BrandMark() {
  return (
    <span className="relative inline-flex h-5 w-7 items-center" aria-hidden="true">
      <span className="h-4 w-4 rounded-full bg-[#3b82f6] shadow-[inset_0_-2px_4px_rgba(29,78,216,0.28)]" />
      <span className="-ml-1 mt-1.5 h-2.5 w-2.5 rounded-full bg-[#60a5fa]" />
    </span>
  );
}

export function Navbar({ isLoggedIn }: { isLoggedIn: boolean }) {
  const [open, setOpen] = useState(false);

  const navLinks = [
    { label: "Meet the crew", href: "#how-it-works" },
    { label: "Features", href: "#features" },
    { label: "Quickstart", href: "#quickstart" },
    { label: "Docs", href: "/docs" },
  ];

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-transparent bg-white/85 backdrop-blur-md">
      <div className="container-page">
        <div className="flex h-14 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-1.5">
            <BrandMark />
            <span className="text-[16px] font-bold tracking-[-0.03em] text-[var(--text)]">
              {SITE.name.toLowerCase()}
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {navLinks.map((l) => (
              <a
                key={l.label}
                href={l.href}
                className="rounded-full px-3 py-1.5 text-[12.5px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {isLoggedIn ? (
              <Link href="/dashboard" className="btn-primary h-8 px-4 text-[12px]">
                Open dashboard
                <ArrowRight className="h-3 w-3" />
              </Link>
            ) : (
              <Link href="/signup" className="btn-primary h-8 px-4 text-[12px]">
                Get started
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>

          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-strong)] bg-white text-[var(--text)] md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-3.5 w-3.5" /> : <Menu className="h-3.5 w-3.5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-[var(--border)] bg-white py-3 md:hidden">
            <nav className="flex flex-col gap-0.5" aria-label="Mobile">
              {navLinks.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="rounded-[8px] px-3 py-2 text-[13px] font-medium text-[var(--text-soft)] hover:bg-[var(--panel)] hover:text-[var(--text)]"
                >
                  {l.label}
                </a>
              ))}
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                onClick={() => setOpen(false)}
                className="rounded-[8px] px-3 py-2 text-[13px] font-medium text-[var(--text-soft)] hover:bg-[var(--panel)] hover:text-[var(--text)]"
              >
                GitHub
              </a>
              <div className="mt-2 flex items-center gap-2 px-1">
                {isLoggedIn ? (
                  <Link href="/dashboard" className="btn-primary h-9 w-full text-[12.5px]" onClick={() => setOpen(false)}>
                    Open dashboard
                  </Link>
                ) : (
                  <>
                    <Link href="/login" className="btn-secondary h-9 flex-1 text-[12.5px]" onClick={() => setOpen(false)}>
                      Log in
                    </Link>
                    <Link href="/signup" className="btn-primary h-9 flex-1 text-[12.5px]" onClick={() => setOpen(false)}>
                      Get started
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
