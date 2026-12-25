"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

const faqs = [
  {
    q: "Is it really free?",
    a: "The software is free and open source (MIT). You bring any SMTP relay you already have — Mailpit for local dev, or free tiers from providers like Brevo or Resend for real sending.",
  },
  {
    q: "Does it guarantee inbox delivery?",
    a: "No. Deliverability depends on your SMTP relay, domain authentication (SPF, DKIM, DMARC), and sending reputation. Dispatchr handles the API, queue, tracking, and logs; your provider handles delivery.",
  },
  {
    q: "How is it different from Resend?",
    a: "Dispatchr is self-hosted, so you own your data and run it on your infrastructure. You bring your own SMTP relay instead of paying per-email SaaS pricing. The API feels familiar to Resend users.",
  },
  {
    q: "What stack is it built with?",
    a: "TypeScript, Hono (API), Next.js (dashboard), Postgres + pg-boss (queue), and a worker. It runs with a single Docker Compose setup.",
  },
];

export function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="section-fit scroll-mt-12">
      <div className="container-page">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
          <div className="reveal" data-reveal>
            <p className="section-kicker">FAQ</p>
            <h2 className="section-heading">Honest answers.</h2>
            <p className="section-sub">
              What Dispatchr does, what it doesn&apos;t, and what you control.
            </p>
          </div>

          <div className="space-y-2.5">
            {faqs.map((faq, i) => {
              const open = openIndex === i;
              return (
                <div
                  key={faq.q}
                  className="reveal surface-card overflow-hidden"
                  data-reveal
                  style={{ transitionDelay: `${i * 40}ms` }}
                >
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left"
                    aria-expanded={open}
                    aria-controls={`faq-panel-${i}`}
                    id={`faq-button-${i}`}
                    onClick={() => setOpenIndex(open ? null : i)}
                  >
                    <span className="text-[13.5px] font-medium text-[var(--text)]">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                  <div
                    id={`faq-panel-${i}`}
                    role="region"
                    aria-labelledby={`faq-button-${i}`}
                    className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-4 pb-4 text-[12.5px] leading-[1.6] text-[var(--text-muted)]">
                        {faq.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
