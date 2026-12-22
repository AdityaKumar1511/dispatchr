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
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/emails", label: "Emails", icon: Mail },
  { href: "/dashboard/domains", label: "Domains", icon: Globe },
  { href: "/dashboard/api-keys", label: "API Keys", icon: KeyRound },
  { href: "/dashboard/webhooks", label: "Webhooks", icon: Webhook },
  { href: "/dashboard/suppressions", label: "Suppressions", icon: ShieldBan },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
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
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const sidebar = (
    <div className="flex h-full flex-col border-r border-[var(--border)] bg-[rgba(5,5,7,0.72)] backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-5">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[var(--border-hover)] bg-[var(--surface)] font-mono text-[11px] font-semibold text-[var(--text)]">
            D
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--text)]">
            Dispatchr
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-4 py-5">
        <div className="px-2 pb-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
          Workspace
        </div>
        <div className="mb-4 truncate px-2 text-[13px] text-[#d4d4d8]">
          {team.name}
        </div>
        <nav className="space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`group relative flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] transition-colors duration-150 ${
                  active
                    ? "bg-[rgba(124,58,237,0.10)] text-[var(--text)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                }`}
              >
                <span
                  className={`absolute left-0 top-2 bottom-2 w-[2px] rounded-full transition-opacity ${
                    active ? "bg-[#a78bfa] opacity-100" : "opacity-0"
                  }`}
                  aria-hidden="true"
                />
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-[#c4b5fd]" : "text-[var(--text-muted)] group-hover:text-[var(--text)]"
                  }`}
                  strokeWidth={1.75}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto border-t border-[var(--border)] p-4">
        <div className="mb-3 rounded-[10px] px-2 py-2">
          <div className="truncate text-[14px] text-[var(--text)]">
            {user.name || "Operator"}
          </div>
          <div className="mt-1 truncate font-mono text-[12px] text-[var(--text-muted)]">
            {user.email}
          </div>
        </div>
        <div className="mb-3 px-2 font-mono text-[11px] uppercase tracking-[0.04em] text-[var(--text-muted)]">
          Provider: {providerMode.toLowerCase()}
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[14px] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:block">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[280px] max-w-[84vw]">{sidebar}</div>
        </div>
      )}

      <div className="min-w-0 lg:pl-[248px]">
        <div className="sticky top-0 z-20 flex h-16 items-center border-b border-[var(--border)] bg-[rgba(5,5,7,0.82)] px-4 backdrop-blur-xl sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="ml-3 text-[14px] font-medium text-[var(--text)]">Dispatchr</span>
        </div>
        <main className="min-w-0 px-6 py-8 sm:px-8 lg:px-10 lg:py-10">
          <div className="mx-auto w-full max-w-[1280px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
