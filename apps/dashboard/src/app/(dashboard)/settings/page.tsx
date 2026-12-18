import { requireDashboardContext } from "@/lib/session";

export const dynamic = "force-dynamic";

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] py-3 last:border-b-0">
      <dt className="text-[13px] text-[var(--text-muted)]">{label}</dt>
      <dd className={`text-right text-[13px] text-[var(--text)] ${mono ? "font-mono text-[12px]" : ""}`}>{value}</dd>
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
  const awsRegion = process.env.AWS_REGION ?? "us-east-1";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--text)]">Settings</h1>
        <p className="mt-1 text-[13px] text-[var(--text-muted)]">
          Runtime configuration for this Dispatchr workspace.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-[var(--border)] bg-[var(--bg)]">
          <div className="border-b border-[var(--border)] px-4 py-3">
            <h2 className="text-[13px] font-medium text-[var(--text)]">Transport</h2>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">How this instance delivers email.</p>
          </div>
          <dl className="px-4">
            <Row label="Provider" value={provider} mono />
            <Row label="API base URL" value={apiBaseUrl} mono />
            <Row
              label={provider === "smtp" ? "SMTP target" : "AWS region"}
              value={provider === "smtp" ? `${smtpHost}:${smtpPort}` : awsRegion}
              mono
            />
            <Row label="Allow unverified domains" value={allowUnverified ? "true" : "false"} mono />
          </dl>
        </section>

        <section className="rounded-lg border border-[var(--border)] bg-[var(--bg)]">
          <div className="border-b border-[var(--border)] px-4 py-3">
            <h2 className="text-[13px] font-medium text-[var(--text)]">Workspace</h2>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">Current workspace and operator.</p>
          </div>
          <dl className="px-4">
            <Row label="Team name" value={ctx.team.name} />
            <Row label="Team slug" value={ctx.team.slug} mono />
            <Row label="Team ID" value={ctx.team.id} mono />
            <Row label="Operator" value={ctx.user.email} mono />
          </dl>
        </section>
      </div>

      <section className="rounded-lg border border-[var(--border)] bg-[var(--bg)]">
        <div className="border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-[13px] font-medium text-[var(--text)]">API example</h2>
          <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">Send an email using the SDK.</p>
        </div>
        <div className="p-4">
          <pre className="overflow-x-auto rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-4 font-mono text-[12px] leading-relaxed text-[var(--text-muted)]">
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
