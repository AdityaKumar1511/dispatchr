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
import { BrandMark } from "./landing/navbar";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Mail;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/dashboard/emails", label: "Emails", icon: Mail },
    ],
  },
  {
    title: "Delivery",
    items: [
      { href: "/dashboard/domains", label: "Domains", icon: Globe },
      { href: "/dashboard/webhooks", label: "Webhooks", icon: Webhook },
      { href: "/dashboard/suppressions", label: "Suppressions", icon: ShieldBan },
    ],
  },
  {
    title: "Workspace",
    items: [
      { href: "/dashboard/api-keys", label: "API Keys", icon: KeyRound },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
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

function getInitials(name: string, email: string) {
  const source = name.trim() || email.split("@")[0] || "D";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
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

  const initials = getInitials(user.name, user.email);

  const sidebar = (
    <div className="flex h-full flex-col bg-[#f7f8fa] px-3 py-3.5">
      <div className="mb-3.5 flex items-center justify-between px-1.5">
        <Link href="/dashboard" className="flex items-center gap-1.5">
          <BrandMark />
          <span className="text-[15px] font-bold tracking-[-0.03em] text-[#0f141c]">
            dispatchr
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#667080] hover:bg-black/5 hover:text-[#0f141c] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* User profile row */}
      <div className="mb-3.5 flex items-center gap-2.5 rounded-[12px] border border-[#eaedf1] bg-white p-2 shadow-[0_2px_6px_rgba(15,20,28,0.03)]">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2752e7] text-[10.5px] font-semibold text-white">
          {initials}
        </div>
        <div className="min-w-0">
          <div className="truncate text-[12px] font-semibold leading-tight text-[#0f141c]">
            {user.name || "Operator"}
          </div>
          <div className="truncate text-[10.5px] leading-tight text-[#8c95a4]">
            {user.email}
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-2.5 overflow-y-auto" aria-label="Primary navigation">
        {NAV_GROUPS.map((group, groupIdx) => (
          <div key={group.title}>
            {groupIdx > 0 && <div className="mx-1.5 mb-2.5 border-t border-[#e8ecf1]" />}
            <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8c95a4]">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-[12.5px] font-medium transition-all duration-150 ${
                      active
                        ? "nav-pill-active"
                        : "border border-transparent text-[#667080] hover:bg-white/70 hover:text-[#0f141c]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-[#2752e7]" : "text-[#8c95a4]"
                      }`}
                      strokeWidth={1.8}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-2.5 border-t border-[#e8ecf1] pt-2.5">
        <div className="mb-1.5 flex items-center justify-between px-2 text-[11px] text-[#667080]">
          <span className="truncate font-medium text-[#363d49]">{team.name}</span>
          <span className="shrink-0 rounded-full bg-[#eef0f5] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[#667080]">
            {providerMode.toLowerCase()}
          </span>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-[12px] font-medium text-[#667080] transition-colors hover:bg-white hover:text-[#0f141c] disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-[var(--text)] lg:h-screen lg:overflow-hidden lg:p-2">
      <div className="flex min-h-screen overflow-hidden bg-white lg:h-full lg:min-h-0 lg:rounded-[18px] lg:border lg:border-[#e6eaf0] lg:shadow-[0_10px_30px_rgba(15,20,28,0.05)]">
        <aside className="hidden w-[224px] shrink-0 border-r border-[#eaedf1] lg:block lg:h-full">
          {sidebar}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-10 w-[256px] max-w-[82vw] border-r border-[#eaedf1] bg-[#f7f8fa] shadow-xl">
              {sidebar}
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col bg-white lg:h-full lg:min-h-0">
          <div className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2.5 border-b border-[#eaedf1] bg-white/90 px-4 backdrop-blur-md lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#dce1e8] bg-white text-[#0f141c]"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <BrandMark />
            <span className="text-[13.5px] font-bold tracking-[-0.02em] text-[#0f141c]">
              dispatchr
            </span>
          </div>

          <main className="min-w-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-6 lg:py-4">
            <div className="mx-auto w-full max-w-[1160px]">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
