"use client";

import { ArrowUpRight, KeyRound, Mail, Server, ShieldBan, Webhook } from "lucide-react";

const features = [
  {
    icon: ArrowUpRight,
    title: "Resend-compatible API",
    description:
      "Drop-in `/emails` endpoint your existing code already understands.",
  },
  {
    icon: Mail,
    title: "Live email logs",
    description:
      "Inspect status, content, headers, and delivery events for every message.",
  },
  {
    icon: Webhook,
    title: "Signed webhooks with retries",
    description:
      "HMAC-signed events, delivery logs, and replay when your endpoint misses one.",
  },
  {
    icon: KeyRound,
    title: "API keys, hashed",
    description:
      "Scoped keys stored as hashes and shown only once when you create them.",
  },
  {
    icon: ShieldBan,
    title: "Suppression list",
    description:
      "Block bounces, complaints, or manual addresses before they get sent again.",
  },
  {
    icon: Server,
    title: "Bring your own provider",
    description:
      "Send through SMTP or AWS SES behind the same provider interface.",
  },
];

export function Features() {
  return (
    <section id="features" className="section-pad scroll-mt-24">
      <div className="container-page">
        <div className="reveal max-w-[680px]" data-reveal>
          <p className="section-kicker">Features</p>
          <h2 className="section-heading">The email basics, done properly.</h2>
          <p className="section-sub">
            Everything you need to send, observe, and control transactional email
            from your own infrastructure.
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="reveal surface-card lift p-7"
                data-reveal
                style={{ transitionDelay: `${i * 60}ms` }}
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[rgba(124,58,237,0.22)] bg-[rgba(124,58,237,0.10)] text-[#c4b5fd]">
                  <Icon className="h-5 w-5" strokeWidth={1.7} />
                </div>
                <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.01em] text-[var(--text)]">
                  {f.title}
                </h3>
                <p className="mt-3 text-[15px] leading-7 text-[var(--text-muted)]">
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
