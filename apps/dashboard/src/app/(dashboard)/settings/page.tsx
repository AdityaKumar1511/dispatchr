import { Server, Settings2, Terminal } from "lucide-react";
import { requireDashboardContext } from "@/lib/session";

export const dynamic = "force-dynamic";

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
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-400">
          06 // RUNTIME CONFIGURATION
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Read-only runtime environment telemetry for this self-hosted
          Dispatchr instance.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded border border-white/[0.08] bg-[#0b0e14] p-5">
          <div className="flex items-center gap-2 border-b border-white/[0.07] pb-3 font-mono text-xs uppercase tracking-[0.14em] text-emerald-300">
            <Server className="h-4 w-4" />
            Transport & API
          </div>

          <dl className="mt-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-white/[0.05] pb-2.5">
              <dt className="text-slate-500">PROVIDER MODE</dt>
              <dd className="rounded border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-200 uppercase">
                {provider}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.05] pb-2.5">
              <dt className="text-slate-500">API BASE URL</dt>
              <dd className="text-slate-200">{apiBaseUrl}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.05] pb-2.5">
              <dt className="text-slate-500">
                {provider === "smtp" ? "SMTP TARGET" : "AWS REGION"}
              </dt>
              <dd className="text-slate-200">
                {provider === "smtp" ? `${smtpHost}:${smtpPort}` : awsRegion}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">ALLOW_UNVERIFIED_DOMAINS</dt>
              <dd
                className={
                  allowUnverified ? "text-amber-300" : "text-emerald-300"
                }
              >
                {allowUnverified ? "true (dev)" : "false (strict)"}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded border border-white/[0.08] bg-[#0b0e14] p-5">
          <div className="flex items-center gap-2 border-b border-white/[0.07] pb-3 font-mono text-xs uppercase tracking-[0.14em] text-emerald-300">
            <Settings2 className="h-4 w-4" />
            Workspace Identity
          </div>

          <dl className="mt-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-white/[0.05] pb-2.5">
              <dt className="text-slate-500">TEAM NAME</dt>
              <dd className="text-slate-200">{ctx.team.name}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.05] pb-2.5">
              <dt className="text-slate-500">TEAM SLUG</dt>
              <dd className="text-emerald-300">{ctx.team.slug}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.05] pb-2.5">
              <dt className="text-slate-500">TEAM ID</dt>
              <dd className="text-slate-300">{ctx.team.id}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">OPERATOR</dt>
              <dd className="text-slate-200">{ctx.user.email}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="rounded border border-white/[0.08] bg-[#0b0e14] p-5">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-slate-300">
          <Terminal className="h-4 w-4 text-emerald-400" />
          Quick SDK Snippet
        </div>
        <pre className="mt-3 overflow-x-auto rounded border border-white/[0.08] bg-[#06070a] p-4 font-mono text-xs text-emerald-200">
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
      </section>
    </div>
  );
}
