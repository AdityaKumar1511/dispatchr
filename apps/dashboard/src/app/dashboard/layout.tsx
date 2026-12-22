import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireDashboardContext } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const ctx = await requireDashboardContext();
  const providerMode = process.env.PROVIDER ?? "smtp";

  return (
    <DashboardShell
      user={ctx.user}
      team={{ name: ctx.team.name, slug: ctx.team.slug }}
      providerMode={providerMode}
    >
      {children}
    </DashboardShell>
  );
}
