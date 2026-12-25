"use client";

import { ArrowUpRight, KeyRound, Mail, Server, ShieldBan, Webhook } from "lucide-react";

const features = [
  {
    icon: ArrowUpRight,
    tint: "#2752e7",
    bg: "rgba(39,82,231,0.09)",
    title: "Resend-compatible API",
    description: "Drop-in `/emails` endpoint your existing code already understands.",
  },
  {
    icon: Mail,
    tint: "#c96f4b",
    bg: "rgba(201,111,75,0.11)",
    title: "Live email logs",
    description: "Inspect status, content, headers, and delivery events per message.",
  },
  {
    icon: Webhook,
    tint: "#6e8f4e",
    bg: "rgba(143,176,112,0.16)",
    title: "Signed webhooks & retries",
    description: "HMAC-signed events, delivery logs, and one-click replay.",
  },
  {
    icon: KeyRound,
    tint: "#0f141c",
    bg: "rgba(15,20,28,0.07)",
    title: "OAuth & hashed API keys",
    description: "Sign in with GitHub or Google, manage team roles, and issue SHA-256 hashed keys.",
  },
  {
    icon: ShieldBan,
    tint: "#b84d4d",
    bg: "rgba(184,77,77,0.10)",
    title: "DNS verification & suppressions",
    description: "Verify domain ownership via DNS TXT and block bounces or manual addresses.",
  },
  {
    icon: Server,
    tint: "#1f9d6c",
    bg: "rgba(31,157,108,0.10)",
    title: "Per-workspace BYO-SMTP",
    description: "Each team connects its own SMTP relay — encrypted at rest with AES-256-GCM.",
  },
];

export function Features() {
  return (
    <section id="features" className="section-fit scroll-mt-12 bg-white">
      <div className="container-page">
        <div className="reveal max-w-[540px]" data-reveal>
          <p className="section-kicker">Features</p>
          <h2 className="section-heading">The email basics, done properly.</h2>
          <p className="section-sub">
            Everything you need to send, observe, and control transactional email
            from your own infrastructure.
          </p>
        </div>

        <div className="mt-7 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="reveal surface-card lift p-5"
                data-reveal
                style={{ transitionDelay: `${i * 40}ms` }}
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-[11px]"
                  style={{ background: f.bg, color: f.tint }}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                </div>
                <h3 className="mt-3.5 text-[14px] font-semibold tracking-[-0.015em] text-[#0f141c]">
                  {f.title}
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#667080]">
                  {f.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
