"use client";

import {
  Globe,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldBan,
  Webhook,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Mail;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/emails", label: "Emails", icon: Mail },
  { href: "/domains", label: "Domains", icon: Globe },
  { href: "/api-keys", label: "API Keys", icon: KeyRound },
  { href: "/webhooks", label: "Webhooks", icon: Webhook },
  { href: "/suppressions", label: "Suppressions", icon: ShieldBan },
  { href: "/settings", label: "Settings", icon: Settings },
];

export interface DashboardShellProps {
  user: {
    name: string;
    email: string;
  };
  team: {
    name: string;
    slug: string;
  };
  providerMode: string;
  children: ReactNode;
}

export function DashboardShell({
  user,
  team,
  providerMode,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const sidebar = (
    <div className="flex h-full flex-col border-r border-[var(--border)] bg-[var(--bg)]">
      <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
        <Link href="/emails" className="flex items-center gap-2.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-[5px] border border-[var(--border-hover)] bg-[var(--panel)] font-mono text-[10px] font-semibold text-[var(--text)]">
            D
          </span>
          <span className="text-[14px] font-semibold tracking-[-0.01em] text-[var(--text)]">
            Dispatchr
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--panel)] hover:text-[var(--text)] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 py-3">
        <div className="px-2 pb-2 text-[11px] font-medium text-[var(--text-muted)]">
          {team.name}
        </div>
        <nav className="space-y-0.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors duration-150 ${
                  active
                    ? "bg-[var(--panel)] text-[var(--text)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--panel-hover)] hover:text-[var(--text)]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-[var(--text)]" : "text-[var(--text-muted)] group-hover:text-[var(--text)]"
                  }`}
                  strokeWidth={1.75}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto border-t border-[var(--border)] p-3">
        <div className="mb-2 rounded-md px-2.5 py-2">
          <div className="truncate text-[13px] text-[var(--text)]">
            {user.name || "Operator"}
          </div>
          <div className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]">
            {user.email}
          </div>
        </div>
        <div className="mb-2 px-2.5 font-mono text-[11px] text-[var(--text-muted)]">
          Mode: {providerMode.toLowerCase()}
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-[var(--text-muted)] transition-colors hover:bg-[var(--panel)] hover:text-[var(--text)] disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-60 max-w-[82vw]">{sidebar}</div>
        </div>
      )}

      <div className="min-w-0 lg:pl-60">
        <div className="sticky top-0 z-20 flex h-14 items-center border-b border-[var(--border)] bg-[var(--bg)]/95 px-4 backdrop-blur sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--panel)] hover:text-[var(--text)]"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="ml-3 text-[13px] font-medium text-[var(--text)]">Dispatchr</span>
        </div>
        <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-[1200px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
