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
      <div className="flex items-center justify-between border-b border-[#eaedf1] bg-[#f7f8fa] px-4 py-2.5">
        <span className="text-[12px] font-semibold text-[#0f141c]">{label}</span>
        <span className="font-mono text-[10.5px] text-[#8c95a4]">TypeScript</span>
      </div>
      <div className="code-surface overflow-x-auto p-4">
        <pre className="font-mono text-[11.5px] leading-[1.65] text-[#e6ebf2]">
          <code>
            {lines.map((line, i) => {
              const isHi = highlight && line.includes(highlight);
              return (
                <div
                  key={i}
                  className={isHi ? "-mx-4 bg-[rgba(44,94,246,0.22)] px-4 text-[#cfe0ff]" : undefined}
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
    <section className="section-fit scroll-mt-12 bg-[#fafbfc]">
      <div className="container-page">
        <div className="reveal max-w-[540px]" data-reveal>
          <p className="section-kicker">Drop-in compatible</p>
          <h2 className="section-heading">Change the base URL. Keep the rest.</h2>
          <p className="section-sub">
            Dispatchr speaks a Resend-style API, so migrating is a one-line
            change — not a rewrite.
          </p>
        </div>

        <div className="mt-7 grid gap-4 lg:grid-cols-2">
          <div className="reveal" data-reveal style={{ transitionDelay: "50ms" }}>
            <CodePanel label="Resend" code={resendCode} />
          </div>
          <div className="reveal" data-reveal style={{ transitionDelay: "100ms" }}>
            <CodePanel label="Dispatchr" code={dispatchrCode} highlight="baseUrl" />
          </div>
        </div>

        <p className="reveal mt-4 text-[12px] text-[#667080]" data-reveal style={{ transitionDelay: "130ms" }}>
          Point the SDK at your Dispatchr instance. Your send calls stay identical.
        </p>
      </div>
    </section>
  );
}
