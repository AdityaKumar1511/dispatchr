"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

const faqs = [
  {
    q: "Is it really free?",
    a: "The software is free and open source (MIT). You pay your own sending provider — for example, AWS SES is roughly $0.10 per 1,000 emails — or use any SMTP server you already have.",
  },
  {
    q: "Does it guarantee inbox delivery?",
    a: "No. Deliverability depends on your sending provider, domain authentication (SPF, DKIM, DMARC), and your sending reputation. Dispatchr handles the API, queue, tracking, and logs; your provider handles delivery.",
  },
  {
    q: "How is it different from Resend?",
    a: "Dispatchr is self-hosted, so you own your data and run it on your infrastructure. You bring your own sender (SMTP or SES) instead of paying per-email SaaS pricing. The API is designed to feel familiar to Resend users.",
  },
  {
    q: "What stack is it built with?",
    a: "TypeScript, Hono (API), Next.js (dashboard), Postgres + pg-boss (queue), and a worker. It runs with a single Docker Compose setup.",
  },
];

export function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="section-pad scroll-mt-24">
      <div className="container-page">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <div className="reveal" data-reveal>
            <p className="section-kicker">FAQ</p>
            <h2 className="section-heading">Honest answers.</h2>
            <p className="section-sub">
              What Dispatchr does, what it doesn&apos;t, and what you&apos;re responsible for.
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, i) => {
              const open = openIndex === i;
              return (
                <div
                  key={faq.q}
                  className="reveal surface-card overflow-hidden"
                  data-reveal
                  style={{ transitionDelay: `${i * 50}ms` }}
                >
                  <button
                    type="button"
                    className="flex w-full items-start justify-between gap-6 px-6 py-5 text-left"
                    aria-expanded={open}
                    aria-controls={`faq-panel-${i}`}
                    id={`faq-button-${i}`}
                    onClick={() => setOpenIndex(open ? null : i)}
                  >
                    <span className="text-[16px] font-medium leading-7 text-[var(--text)]">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`mt-1 h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                  <div
                    id={`faq-panel-${i}`}
                    role="region"
                    aria-labelledby={`faq-button-${i}`}
                    className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-6 pb-6 text-[15px] leading-7 text-[var(--text-muted)]">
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
