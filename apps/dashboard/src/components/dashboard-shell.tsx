"use client";

import {
  Activity,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldBan,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";
import { ArrowUpRight } from "./arrow-icon";
import { LivePulseDot } from "./status-pill";

interface NavItem {
  href: string;
  label: string;
  code: string;
  icon: typeof Activity;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", code: "01", icon: Activity },
  { href: "/emails", label: "Emails", code: "02", icon: Mail },
  { href: "/domains", label: "Domains", code: "03", icon: Globe },
  { href: "/api-keys", label: "API Keys", code: "04", icon: KeyRound },
  { href: "/suppressions", label: "Suppressions", code: "05", icon: ShieldBan },
  { href: "/settings", label: "Settings", code: "06", icon: Settings },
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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-[rgba(238,227,209,0.16)] bg-[#070709]/95 backdrop-blur-md">
      <div>
        <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.16)] px-4 py-4">
          <Link href="/" className="group flex items-center gap-3">
            <span
              className="inline-flex h-9 items-center justify-center bg-[#f85e34] px-2.5 font-display text-lg font-bold tracking-[-0.02em] text-[#020202] transition-transform duration-200 group-hover:scale-105 group-hover:bg-[#f8a351]"
              style={{
                clipPath:
                  "polygon(0% 4%, 100% 0%, 96% 96%, 2% 100%)",
              }}
            >
              DP
            </span>
            <div>
              <div className="font-display text-lg font-bold uppercase tracking-[0.02em] leading-none text-[#eee3d1]">
                Dispatchr
              </div>
              <div className="mt-1 font-mono text-[9.5px] tracking-[0.14em] text-[#f8a351]">
                CTRL // {providerMode.toUpperCase()}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1 text-[#eee3d1]/60 hover:text-[#eee3d1] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[rgba(238,227,209,0.14)] px-4 py-3.5">
          <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[rgba(238,227,209,0.52)]">
            Active Workspace
          </div>
          <div className="mt-1 truncate text-sm font-medium text-[#eee3d1]">
            {team.name}
          </div>
          <div className="truncate font-mono text-[10px] tracking-wider text-[#f85e34]">
            {team.slug}
          </div>
        </div>

        <nav className="space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`group flex items-center justify-between border px-3 py-2.5 text-xs transition-all duration-150 ${
                  active
                    ? "border-[#f85e34]/55 bg-[#f85e34]/[0.12] text-[#eee3d1] shadow-[inset_2px_0_0_#f85e34]"
                    : "border-transparent text-[rgba(238,227,209,0.68)] hover:border-[rgba(238,227,209,0.16)] hover:bg-white/[0.03] hover:text-[#eee3d1]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      active
                        ? "text-[#f85e34]"
                        : "text-[rgba(238,227,209,0.45)] group-hover:text-[#f8a351]"
                    }`}
                  />
                  <span className="font-medium tracking-wide">{item.label}</span>
                </span>
                <span
                  className={`font-mono text-[9.5px] tracking-[0.14em] ${
                    active
                      ? "text-[#f85e34]"
                      : "text-[rgba(238,227,209,0.34)] group-hover:text-[rgba(238,227,209,0.65)]"
                  }`}
                >
                  {item.code}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[rgba(238,227,209,0.16)] p-4">
        <div className="mb-3 border border-[rgba(238,227,209,0.14)] bg-[#020202] p-3">
          <div className="truncate text-xs font-medium text-[#eee3d1]">
            {user.name || "Operator"}
          </div>
          <div className="mt-0.5 truncate font-mono text-[10px] text-[rgba(238,227,209,0.58)]">
            {user.email}
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center justify-center gap-2 border border-[rgba(238,227,209,0.18)] bg-[#0c0c0e] px-3 py-2 font-mono text-[10px] font-bold tracking-[0.14em] text-[#eee3d1]/80 transition hover:border-[#ce1f1a]/70 hover:bg-[#ce1f1a]/15 hover:text-[#ff867c] disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          {signingOut ? "DISCONNECTING..." : "SIGN OUT"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-transparent text-[#eee3d1]">
      {/* Desktop rail */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw]">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[rgba(238,227,209,0.16)] bg-[#020202]/85 px-4 py-3 backdrop-blur-md sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="border border-[rgba(238,227,209,0.2)] p-1.5 text-[#eee3d1] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[rgba(238,227,209,0.58)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#f85e34]" />
              <span>DISPATCHR</span>
              <span className="text-[rgba(238,227,209,0.3)]">/</span>
              <span className="text-[#eee3d1]">
                {pathname === "/" ? "OVERVIEW" : pathname.slice(1).toUpperCase()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/emails"
              className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#eee3d1]/80 underline-sweep hover:text-[#f85e34]"
            >
              <span>LIVE STREAM</span>
              <ArrowUpRight size={12} />
            </Link>
            <span className="hidden md:inline-flex items-center border border-[rgba(238,227,209,0.18)] bg-[#0c0c0e] px-2.5 py-1 font-mono text-[9.5px] font-bold tracking-[0.14em] text-[#f8a351]">
              MODE:{providerMode.toUpperCase()}
            </span>
            <LivePulseDot label="ONLINE" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
