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
  Terminal,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";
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
    <div className="flex h-full flex-col justify-between bg-[#080a0f] border-r border-white/[0.08]">
      <div>
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-8 w-8 items-center justify-center rounded border border-emerald-400/35 bg-emerald-500/10 text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.16)]">
              <Terminal className="h-4 w-4" />
            </span>
            <div>
              <div className="font-mono text-xs font-semibold tracking-[0.16em] text-white">
                DISPATCHR
              </div>
              <div className="font-mono text-[10px] tracking-[0.12em] text-slate-400">
                CTRL // {providerMode.toUpperCase()}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-white/[0.06] px-4 py-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
            Active Workspace
          </div>
          <div className="mt-1 truncate text-xs font-medium text-slate-200">
            {team.name}
          </div>
          <div className="font-mono text-[11px] text-emerald-400/80 truncate">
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
                className={`group flex items-center justify-between rounded border px-3 py-2 text-xs transition-all duration-150 ${
                  active
                    ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200 shadow-[inset_0_0_20px_rgba(52,211,153,0.06)]"
                    : "border-transparent text-slate-400 hover:border-white/[0.08] hover:bg-white/[0.03] hover:text-slate-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      active
                        ? "text-emerald-300"
                        : "text-slate-500 group-hover:text-slate-300"
                    }`}
                  />
                  <span className="font-medium tracking-wide">{item.label}</span>
                </span>
                <span
                  className={`font-mono text-[10px] ${
                    active ? "text-emerald-400" : "text-slate-600"
                  }`}
                >
                  {item.code}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/[0.08] p-4">
        <div className="mb-3 rounded border border-white/[0.07] bg-[#0d1119] p-2.5">
          <div className="truncate text-xs font-medium text-slate-200">
            {user.name || "Operator"}
          </div>
          <div className="truncate font-mono text-[11px] text-slate-400">
            {user.email}
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center justify-center gap-2 rounded border border-white/[0.09] bg-white/[0.02] px-3 py-1.5 font-mono text-[11px] tracking-[0.08em] text-slate-300 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-200 disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          {signingOut ? "DISCONNECTING..." : "SIGN OUT"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#06070a] text-[#eef1f6]">
      {/* Desktop rail */}
      <aside className="hidden lg:block lg:w-60 lg:shrink-0">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main telemetry viewport */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.08] bg-[#06070a]/85 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded border border-white/[0.09] p-1.5 text-slate-300 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.12em] text-slate-400">
              <span className="text-emerald-400">$</span>
              <span>dispatchr</span>
              <span className="text-slate-600">/</span>
              <span className="text-slate-200">
                {pathname === "/" ? "overview" : pathname.slice(1)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center rounded border border-white/[0.08] bg-[#0b0e14] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-slate-300">
              PROVIDER:{providerMode.toUpperCase()}
            </span>
            <LivePulseDot label="TELEMETRY ONLINE" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
