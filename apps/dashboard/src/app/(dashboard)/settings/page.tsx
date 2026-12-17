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
      <div className="border-b border-[rgba(238,227,209,0.16)] pb-5">
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f85e34]">
          06 // RUNTIME CONFIGURATION
        </div>
        <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-[-0.02em] text-[#eee3d1] sm:text-5xl">
          System{" "}
          <em className="font-serif font-normal italic lowercase text-[#f8a351]">
            settings
          </em>
        </h1>
        <p className="mt-2 text-sm text-[rgba(238,227,209,0.68)]">
          Read-only environment dossier for this self-hosted Dispatchr node.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="mv-plate p-5">
          <div className="flex items-center gap-2 border-b border-[rgba(238,227,209,0.14)] pb-3 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#f85e34]">
            <Server className="h-4 w-4" />
            Transport & API
          </div>

          <dl className="mt-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.1)] pb-2.5">
              <dt className="text-[rgba(238,227,209,0.55)]">PROVIDER MODE</dt>
              <dd className="border border-[#f85e34]/45 bg-[#f85e34]/12 px-2.5 py-0.5 font-bold uppercase text-[#f85e34]">
                {provider}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.1)] pb-2.5">
              <dt className="text-[rgba(238,227,209,0.55)]">API BASE URL</dt>
              <dd className="text-[#eee3d1]">{apiBaseUrl}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.1)] pb-2.5">
              <dt className="text-[rgba(238,227,209,0.55)]">
                {provider === "smtp" ? "SMTP TARGET" : "AWS REGION"}
              </dt>
              <dd className="text-[#eee3d1]">
                {provider === "smtp" ? `${smtpHost}:${smtpPort}` : awsRegion}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[rgba(238,227,209,0.55)]">
                ALLOW_UNVERIFIED_DOMAINS
              </dt>
              <dd
                className={
                  allowUnverified ? "text-[#f8a351]" : "text-[#4ade80]"
                }
              >
                {allowUnverified ? "true (dev)" : "false (strict)"}
              </dd>
            </div>
          </dl>
        </section>

        <section className="mv-plate p-5">
          <div className="flex items-center gap-2 border-b border-[rgba(238,227,209,0.14)] pb-3 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#f85e34]">
            <Settings2 className="h-4 w-4" />
            Workspace Dossier
          </div>

          <dl className="mt-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.1)] pb-2.5">
              <dt className="text-[rgba(238,227,209,0.55)]">TEAM NAME</dt>
              <dd className="text-[#eee3d1]">{ctx.team.name}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.1)] pb-2.5">
              <dt className="text-[rgba(238,227,209,0.55)]">TEAM SLUG</dt>
              <dd className="text-[#f8a351]">{ctx.team.slug}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[rgba(238,227,209,0.1)] pb-2.5">
              <dt className="text-[rgba(238,227,209,0.55)]">TEAM ID</dt>
              <dd className="text-[rgba(238,227,209,0.78)]">{ctx.team.id}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[rgba(238,227,209,0.55)]">OPERATOR</dt>
              <dd className="text-[#eee3d1]">{ctx.user.email}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="mv-plate p-5">
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#eee3d1]">
          <Terminal className="h-4 w-4 text-[#f85e34]" />
          Quick SDK Snippet
        </div>
        <pre className="mt-3 overflow-x-auto border border-[rgba(238,227,209,0.16)] bg-[#020202] p-4 font-mono text-xs text-[#f8a351]">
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
