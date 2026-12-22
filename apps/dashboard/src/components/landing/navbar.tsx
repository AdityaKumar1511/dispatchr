"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { GITHUB_URL, SITE } from "@/lib/site";

export function Navbar({ isLoggedIn }: { isLoggedIn: boolean }) {
  const [open, setOpen] = useState(false);

  const navLinks = [
    { label: "Features", href: "#features" },
    { label: "How it works", href: "#how-it-works" },
    { label: "Quickstart", href: "#quickstart" },
    { label: "Docs", href: "/docs" },
    { label: "GitHub", href: GITHUB_URL, external: true },
  ];

  return (
    <div className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6">
      <div className="mx-auto max-w-[1120px]">
        <div className="rounded-full border border-[rgba(255,255,255,0.10)] bg-[rgba(12,12,16,0.72)] px-4 shadow-[0_8px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:px-5">
          <div className="flex h-14 items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[rgba(255,255,255,0.14)] bg-[rgba(255,255,255,0.04)] font-mono text-[11px] font-semibold text-[var(--text)]">
                D
              </span>
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--text)]">
                {SITE.name}
              </span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
              {navLinks.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target={l.external ? "_blank" : undefined}
                  rel={l.external ? "noreferrer" : undefined}
                  className="rounded-full px-3.5 py-2 text-[14px] text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                >
                  {l.label}
                </a>
              ))}
            </nav>

            <div className="hidden items-center gap-2 md:flex">
              {isLoggedIn ? (
                <Link href="/dashboard" className="btn-primary h-10 px-5 text-[14px]">
                  Dashboard
                </Link>
              ) : (
                <>
                  <Link href="/login" className="btn-ghost-light">
                    Log in
                  </Link>
                  <Link href="/signup" className="btn-primary h-10 px-5 text-[14px]">
                    Get started
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] md:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>

          {open && (
            <div className="border-t border-[var(--border)] py-4 md:hidden">
              <nav className="flex flex-col gap-1" aria-label="Mobile">
                {navLinks.map((l) => (
                  <a
                    key={l.label}
                    href={l.href}
                    target={l.external ? "_blank" : undefined}
                    rel={l.external ? "noreferrer" : undefined}
                    onClick={() => setOpen(false)}
                    className="rounded-[10px] px-3 py-2.5 text-[14px] text-[var(--text-muted)] hover:bg-[rgba(255,255,255,0.04)] hover:text-[var(--text)]"
                  >
                    {l.label}
                  </a>
                ))}
                <div className="mt-3 flex items-center gap-3 px-1">
                  {isLoggedIn ? (
                    <Link href="/dashboard" className="btn-primary h-10 w-full text-[14px]" onClick={() => setOpen(false)}>
                      Dashboard
                    </Link>
                  ) : (
                    <>
                      <Link href="/login" className="btn-secondary h-10 flex-1 px-4 text-[14px]" onClick={() => setOpen(false)}>
                        Log in
                      </Link>
                      <Link href="/signup" className="btn-primary h-10 flex-1 px-4 text-[14px]" onClick={() => setOpen(false)}>
                        Get started
                      </Link>
                    </>
                  )}
                </div>
              </nav>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
