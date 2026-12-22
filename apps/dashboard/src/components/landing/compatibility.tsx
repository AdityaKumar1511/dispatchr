"use client";

const resendCode = `import { Resend } from "resend";

const resend = new Resend("re_your_api_key");

await resend.emails.send({
  from: "Acme <hello@acme.com>",
  to: ["you@example.com"],
  subject: "Hello",
  html: "<p>It works.</p>",
});`;

const dispatchrCode = `import { Resend } from "resend";

const resend = new Resend("re_your_api_key", {
  baseUrl: "http://localhost:3001", // your Dispatchr
});

await resend.emails.send({
  from: "Acme <hello@acme.com>",
  to: ["you@example.com"],
  subject: "Hello",
  html: "<p>It works.</p>",
});`;

function CodePanel({
  label,
  code,
  highlight,
}: {
  label: string;
  code: string;
  highlight?: string;
}) {
  const lines = code.split("\n");
  return (
    <div className="surface-card min-w-0 overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[rgba(255,255,255,0.02)] px-4 py-3">
        <span className="text-[13px] font-medium text-[var(--text)]">{label}</span>
        <span className="font-mono text-[11px] text-[var(--text-muted)]">TypeScript</span>
      </div>
      <div className="overflow-x-auto p-5">
        <pre className="font-mono text-[12px] leading-7 text-[#d4d4d8] sm:text-[13px]">
          <code>
            {lines.map((line, i) => {
              const isHi = highlight && line.includes(highlight);
              return (
                <div
                  key={i}
                  className={isHi ? "-mx-5 bg-[rgba(124,58,237,0.14)] px-5 text-[#e9d5ff]" : undefined}
                >
                  {line || " "}
                </div>
              );
            })}
          </code>
        </pre>
      </div>
    </div>
  );
}

export function Compatibility() {
  return (
    <section className="section-pad scroll-mt-24">
      <div className="container-page">
        <div className="reveal max-w-[700px]" data-reveal>
          <p className="section-kicker">Drop-in compatible</p>
          <h2 className="section-heading">Change the base URL. Keep the rest.</h2>
          <p className="section-sub">
            Dispatchr speaks a Resend-style API, so migrating is a one-line
            change — not a rewrite.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          <div className="reveal" data-reveal style={{ transitionDelay: "60ms" }}>
            <CodePanel label="Resend" code={resendCode} />
          </div>
          <div className="reveal" data-reveal style={{ transitionDelay: "120ms" }}>
            <CodePanel label="Dispatchr" code={dispatchrCode} highlight="baseUrl" />
          </div>
        </div>

        <p className="reveal mt-6 text-[14px] text-[var(--text-muted)]" data-reveal style={{ transitionDelay: "160ms" }}>
          Point the SDK at your Dispatchr instance. Your send calls stay the same.
        </p>
      </div>
    </section>
  );
}
