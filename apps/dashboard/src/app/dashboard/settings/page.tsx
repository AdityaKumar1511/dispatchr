import { SmtpSettingsCard } from "@/components/smtp-settings-card";
import { TeamMembersCard } from "@/components/team-members-card";
import { requireDashboardContext } from "@/lib/session";

export const dynamic = "force-dynamic";

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] py-2.5 last:border-b-0">
      <dt className="text-[12px] text-[var(--text-muted)]">{label}</dt>
      <dd className={`text-right text-[12px] text-[var(--text)] ${mono ? "font-mono text-[11.5px]" : "font-medium"}`}>{value}</dd>
    </div>
  );
}

export default async function SettingsPage() {
  const ctx = await requireDashboardContext();
  const provider = (process.env.PROVIDER ?? "smtp").toLowerCase();
  const apiBaseUrl = process.env.API_BASE_URL ?? "http://localhost:3001";
  const allowUnverified = process.env.ALLOW_UNVERIFIED_DOMAINS === "true";
  const smtpHost = process.env.SMTP_HOST ?? "localhost";
  const smtpPort = process.env.SMTP_PORT ?? "1025";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-bold tracking-[-0.025em] text-[var(--text)]">Settings</h1>
        <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
          Connect your workspace SMTP relay, manage members, and inspect runtime config.
        </p>
      </div>

      <SmtpSettingsCard />
      <TeamMembersCard />

      <div className="grid gap-3.5 lg:grid-cols-2">
        <section className="surface-card">
          <div className="border-b border-[var(--border)] px-5 py-3">
            <h2 className="text-[12.5px] font-semibold text-[var(--text)]">Server fallback transport</h2>
            <p className="text-[11px] text-[var(--text-muted)]">Used when no workspace SMTP relay is set (if enabled).</p>
          </div>
          <dl className="px-5">
            <Row label="Provider" value={provider} mono />
            <Row label="API base URL" value={apiBaseUrl} mono />
            <Row label="Default SMTP" value={`${smtpHost}:${smtpPort}`} mono />
            <Row label="Allow unverified domains" value={allowUnverified ? "true" : "false"} mono />
          </dl>
        </section>

        <section className="surface-card">
          <div className="border-b border-[var(--border)] px-5 py-3">
            <h2 className="text-[12.5px] font-semibold text-[var(--text)]">Workspace</h2>
            <p className="text-[11px] text-[var(--text-muted)]">Current workspace and operator.</p>
          </div>
          <dl className="px-5">
            <Row label="Team name" value={ctx.team.name} />
            <Row label="Team slug" value={ctx.team.slug} mono />
            <Row label="Team ID" value={ctx.team.id} mono />
            <Row label="Your role" value={ctx.role} mono />
            <Row label="Operator" value={ctx.user.email} mono />
          </dl>
        </section>
      </div>

      <section className="surface-card overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-3">
          <h2 className="text-[12.5px] font-semibold text-[var(--text)]">API example</h2>
          <p className="text-[11px] text-[var(--text-muted)]">Send an email using the SDK.</p>
        </div>
        <div className="code-surface p-4">
          <pre className="overflow-x-auto font-mono text-[11.5px] leading-[1.6] text-[#e6ebf2]">
{`import { Dispatchr } from "@dispatchr/sdk";

const dispatchr = new Dispatchr(process.env.DISPATCHR_API_KEY!, {
  baseUrl: "${apiBaseUrl}",
});

await dispatchr.emails.send({
  from: "Dispatchr <hello@example.com>",
  to: "${ctx.user.email}",
  subject: "Hello from Dispatchr",
  html: "<p>Delivered via self-hosted queue.</p>",
});`}
          </pre>
        </div>
      </section>
    </div>
  );
}
