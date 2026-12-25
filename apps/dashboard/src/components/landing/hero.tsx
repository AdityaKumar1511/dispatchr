"use client";

import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, KeyRound, Mail, Server } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const CREW = [
  {
    name: "Intake",
    role: "Validates API",
    dot: "#c96f4b",
    cardTitle: "POST /emails validated",
    cardSub: "Rate-limited & idempotent",
  },
  {
    name: "Queue",
    role: "Persists jobs",
    dot: "#8c95a4",
    cardTitle: "Queued in Postgres",
    cardSub: "Retries with pg-boss",
  },
  {
    name: "Worker",
    role: "Sends via SMTP",
    dot: "#2752e7",
    cardTitle: "Welcome email sent",
    cardSub: "Ready for your review",
  },
  {
    name: "Hooks",
    role: "Tracks & signs",
    dot: "#8fb070",
    cardTitle: "Webhook delivered",
    cardSub: "HMAC-signed event",
  },
] as const;

const STEPS = [
  {
    num: "01",
    icon: Server,
    title: "Sign in with OAuth",
    desc: "Start with GitHub or Google — no personal email setup required.",
    href: "#quickstart",
  },
  {
    num: "02",
    icon: KeyRound,
    title: "Connect BYO-SMTP & DNS",
    desc: "Add your encrypted SMTP relay in Settings and verify domain TXT ownership.",
    href: "#features",
  },
  {
    num: "03",
    icon: Mail,
    title: "Send an email",
    desc: "Use your existing Resend-style request and inspect every event live.",
    href: "#how-it-works",
  },
];

function TerraBlob({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 180 185" className={`h-full w-full transition-transform duration-300 ${active ? "-translate-y-1.5 scale-[1.03]" : ""}`} aria-hidden="true">
      <defs>
        <radialGradient id="terraBody" cx="38%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#e28f6c" />
          <stop offset="55%" stopColor="#c96f4b" />
          <stop offset="100%" stopColor="#9c4e31" />
        </radialGradient>
        <radialGradient id="terraHead" cx="36%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#e89a78" />
          <stop offset="58%" stopColor="#cc734f" />
          <stop offset="100%" stopColor="#9f5133" />
        </radialGradient>
        <radialGradient id="terraShadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(15,20,28,0.16)" />
          <stop offset="100%" stopColor="rgba(15,20,28,0)" />
        </radialGradient>
      </defs>
      <ellipse cx="90" cy="172" rx="56" ry="9" fill="url(#terraShadow)" />
      {/* Feet */}
      <ellipse cx="66" cy="166" rx="18" ry="8" fill="#a85637" />
      <ellipse cx="114" cy="166" rx="18" ry="8" fill="#a85637" />
      {/* Body */}
      <path d="M52 108 C46 130, 48 164, 90 165 C132 164, 134 130, 128 108 Z" fill="url(#terraBody)" />
      {/* Arms */}
      <ellipse cx="46" cy="133" rx="12" ry="26" transform="rotate(14 46 133)" fill="url(#terraBody)" />
      <ellipse cx="134" cy="133" rx="12" ry="26" transform="rotate(-14 134 133)" fill="url(#terraBody)" />
      {/* Head (distinct oval pill) */}
      <ellipse cx="90" cy="76" rx="60" ry="38" transform="rotate(-6 90 76)" fill="url(#terraHead)" />
      {/* Glossy dot eyes & subtle smile */}
      <circle cx="80" cy="84" r="3.2" fill="#17191d" />
      <circle cx="112" cy="81" r="3.2" fill="#17191d" />
      <circle cx="79" cy="82.8" r="1" fill="#ffffff" opacity="0.7" />
      <circle cx="111" cy="79.8" r="1" fill="#ffffff" opacity="0.7" />
    </svg>
  );
}

function CreamBlob({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 180 185" className={`h-full w-full transition-transform duration-300 ${active ? "-translate-y-1.5 scale-[1.03]" : ""}`} aria-hidden="true">
      <defs>
        <radialGradient id="creamBody" cx="38%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#faf7f2" />
          <stop offset="62%" stopColor="#ece6dc" />
          <stop offset="100%" stopColor="#cfc7b9" />
        </radialGradient>
        <radialGradient id="creamShadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(15,20,28,0.14)" />
          <stop offset="100%" stopColor="rgba(15,20,28,0)" />
        </radialGradient>
      </defs>
      <ellipse cx="86" cy="172" rx="54" ry="9" fill="url(#creamShadow)" />
      {/* Feet */}
      <ellipse cx="64" cy="166" rx="17" ry="8" fill="#cfc6b7" />
      <ellipse cx="106" cy="166" rx="17" ry="8" fill="#cfc6b7" />
      {/* Pear body */}
      <path d="M84 44 C118 44, 134 86, 136 126 C137 158, 118 167, 86 167 C50 167, 36 154, 42 118 C48 80, 56 44, 84 44 Z" fill="url(#creamBody)" />
      {/* Left relaxed arm */}
      <ellipse cx="42" cy="126" rx="12" ry="26" transform="rotate(24 42 126)" fill="url(#creamBody)" />
      {/* Right waving arm pointing toward floating card */}
      <ellipse cx="136" cy="108" rx="11" ry="27" transform="rotate(48 136 108)" fill="url(#creamBody)" />
      {/* Eyes & smile */}
      <circle cx="88" cy="82" r="3" fill="#1b1e23" />
      <circle cx="110" cy="82" r="3" fill="#1b1e23" />
      <path d="M97 86 Q100 90 103 86" fill="none" stroke="#1b1e23" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

function BlueBlob({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 185 185" className={`h-full w-full transition-transform duration-300 ${active ? "-translate-y-1.5 scale-[1.03]" : ""}`} aria-hidden="true">
      <defs>
        <radialGradient id="blueBody" cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#4f79ff" />
          <stop offset="55%" stopColor="#2650e4" />
          <stop offset="100%" stopColor="#1632a6" />
        </radialGradient>
        <radialGradient id="blueShadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(15,20,28,0.18)" />
          <stop offset="100%" stopColor="rgba(15,20,28,0)" />
        </radialGradient>
      </defs>
      <ellipse cx="94" cy="172" rx="56" ry="9" fill="url(#blueShadow)" />
      {/* Feet */}
      <ellipse cx="70" cy="166" rx="18" ry="8" fill="#152f9a" />
      <ellipse cx="118" cy="166" rx="18" ry="8" fill="#152f9a" />
      {/* Cute top tuft */}
      <ellipse cx="86" cy="48" rx="12" ry="11" transform="rotate(-18 86 48)" fill="url(#blueBody)" />
      {/* Round chubby body */}
      <path d="M92 50 C134 50, 150 86, 150 124 C150 156, 128 167, 92 167 C56 167, 36 154, 38 122 C40 86, 54 50, 92 50 Z" fill="url(#blueBody)" />
      {/* Eyes */}
      <circle cx="72" cy="100" r="3.6" fill="#0d1324" />
      <circle cx="102" cy="100" r="3.6" fill="#0d1324" />
      <circle cx="70.8" cy="98.6" r="1.1" fill="#ffffff" opacity="0.85" />
      <circle cx="100.8" cy="98.6" r="1.1" fill="#ffffff" opacity="0.85" />
      {/* Holding sleek white laptop */}
      <g transform="rotate(6 82 134)">
        <rect x="44" y="114" width="64" height="40" rx="5" fill="#f3f5f8" stroke="#d9dfe8" strokeWidth="1.5" />
        <rect x="42" y="150" width="70" height="5" rx="2.5" fill="#dce1ea" />
        <circle cx="76" cy="134" r="3.5" fill="#cbd3e0" />
      </g>
      {/* Cute blue hands gripping laptop */}
      <ellipse cx="44" cy="136" rx="10" ry="11" fill="#2d5af0" />
      <ellipse cx="110" cy="139" rx="10" ry="11" fill="#2d5af0" />
    </svg>
  );
}

function SageBlob({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 160 220" className={`h-full w-full transition-transform duration-300 ${active ? "-translate-y-1.5 scale-[1.03]" : ""}`} aria-hidden="true">
      <defs>
        <radialGradient id="sageBody" cx="38%" cy="22%" r="74%">
          <stop offset="0%" stopColor="#d7e4be" />
          <stop offset="56%" stopColor="#b9cc9e" />
          <stop offset="100%" stopColor="#8fa473" />
        </radialGradient>
        <radialGradient id="sageShadow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(15,20,28,0.15)" />
          <stop offset="100%" stopColor="rgba(15,20,28,0)" />
        </radialGradient>
      </defs>
      <ellipse cx="80" cy="208" rx="44" ry="8" fill="url(#sageShadow)" />
      {/* Feet */}
      <ellipse cx="64" cy="202" rx="13" ry="7" fill="#8d9f73" />
      <ellipse cx="96" cy="202" rx="13" ry="7" fill="#8d9f73" />
      {/* Tall slender body */}
      <path d="M80 18 C102 18, 108 58, 114 114 C120 162, 122 199, 80 201 C38 199, 40 162, 46 114 C52 58, 58 18, 80 18 Z" fill="url(#sageBody)" />
      {/* Arms */}
      <ellipse cx="42" cy="144" rx="10" ry="26" transform="rotate(16 42 144)" fill="url(#sageBody)" />
      <ellipse cx="118" cy="144" rx="10" ry="26" transform="rotate(-16 118 144)" fill="url(#sageBody)" />
      {/* Eyes & sweet smile */}
      <circle cx="71" cy="54" r="3" fill="#1b1e23" />
      <circle cx="89" cy="54" r="3" fill="#1b1e23" />
      <path d="M76 62 Q80 66 84 62" fill="none" stroke="#1b1e23" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

function PlantProp({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 110 150"
      className={`h-full w-full ${flip ? "-scale-x-100" : ""}`}
      aria-hidden="true"
    >
      {/* Stacked minimal white books */}
      <rect x="6" y="132" width="84" height="10" rx="2" fill="#e9ecf1" />
      <rect x="10" y="122" width="76" height="10" rx="2" fill="#f3f5f8" />
      {/* Ceramic pot */}
      <path d="M22 86 H68 L62 122 H28 Z" fill="#f1f3f6" stroke="#e2e6ec" strokeWidth="1" />
      {/* Leaves */}
      <path d="M44 86 C32 62, 16 54, 10 38 C28 38, 42 54, 46 86 Z" fill="#7c9868" />
      <path d="M46 86 C52 54, 62 36, 78 24 C74 44, 62 66, 48 86 Z" fill="#638050" />
      <path d="M45 86 C38 56, 36 32, 42 16 C52 34, 52 58, 46 86 Z" fill="#8ca876" />
      <path d="M46 86 C60 68, 76 60, 92 54 C80 72, 62 82, 46 86 Z" fill="#6e8c5b" />
    </svg>
  );
}

export function Hero({ isLoggedIn }: { isLoggedIn: boolean }) {
  const [active, setActive] = useState(2);
  const current = CREW[active] ?? CREW[2];

  const prev = () => setActive((i) => (i - 1 + CREW.length) % CREW.length);
  const next = () => setActive((i) => (i + 1) % CREW.length);

  return (
    <section className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-white pt-14">
      {/* Subtle studio floor gradient */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] bg-[linear-gradient(180deg,rgba(246,247,250,0)_0%,rgba(240,242,246,0.75)_72%,rgba(255,255,255,1)_100%)]"
        aria-hidden="true"
      />

      {/* Top copy */}
      <div className="container-page relative z-10 pt-5 text-center sm:pt-7">
        <h1 className="mx-auto max-w-[680px] text-balance text-[34px] font-bold leading-[1.04] tracking-[-0.04em] text-[#0f141c] sm:text-[46px] lg:text-[52px]">
          A little email API.
          <br />
          A lot more control.
        </h1>

        <p className="mx-auto mt-2.5 max-w-[440px] text-[13.5px] leading-[1.5] text-[#667080] sm:text-[14.5px]">
          Your self-hosted email crew, right on your infrastructure.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <Link href={isLoggedIn ? "/dashboard" : "/signup"} className="btn-primary">
            {isLoggedIn ? "Open dashboard" : "Get started free"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <a href="#quickstart" className="btn-secondary">
            <BookOpen className="h-3.5 w-3.5 text-[#667080]" />
            Setup guide
            <ArrowRight className="h-3 w-3 text-[#8c95a4]" />
          </a>
        </div>
      </div>

      {/* Clay crew studio stage */}
      <div className="relative z-10 mx-auto mt-4 flex w-full max-w-[1160px] flex-1 flex-col justify-end px-2 sm:px-6">
        <div className="relative mx-auto flex w-full max-w-[1000px] items-end justify-between gap-1 pb-1 sm:gap-4">
          {/* Far left plant prop */}
          <div className="pointer-events-none -ml-6 hidden h-[135px] w-[96px] shrink-0 opacity-90 blur-[0.3px] lg:block">
            <PlantProp />
          </div>

          {/* 1. Terra (Intake) */}
          <div className="relative flex w-[24%] max-w-[175px] flex-col items-center">
            <button
              type="button"
              onClick={() => setActive(0)}
              className={`blob-tag mb-1.5 hidden cursor-pointer transition-all hover:-translate-y-0.5 sm:inline-flex ${
                active === 0 ? "ring-1 ring-[#c96f4b]/35" : ""
              }`}
            >
              <span className="flex items-center gap-1.5 text-[10.5px] font-semibold leading-tight text-[#0f141c]">
                <span className="h-2 w-2 rounded-full bg-[#c96f4b]" />
                {CREW[0].name}
              </span>
              <span className="mt-0.5 text-[9.5px] leading-tight text-[#8c95a4]">
                {CREW[0].role}
              </span>
            </button>
            <button type="button" onClick={() => setActive(0)} className="w-full cursor-pointer" aria-label="Select Intake">
              <TerraBlob active={active === 0} />
            </button>
          </div>

          {/* 2. Cream (Queue) */}
          <div className="relative flex w-[24%] max-w-[175px] flex-col items-center">
            <button
              type="button"
              onClick={() => setActive(1)}
              className={`blob-tag mb-1.5 hidden cursor-pointer transition-all hover:-translate-y-0.5 sm:inline-flex ${
                active === 1 ? "ring-1 ring-[#8c95a4]/45" : ""
              }`}
            >
              <span className="flex items-center gap-1.5 text-[10.5px] font-semibold leading-tight text-[#0f141c]">
                <span className="h-2 w-2 rounded-full bg-[#8c95a4]" />
                {CREW[1].name}
              </span>
              <span className="mt-0.5 text-[9.5px] leading-tight text-[#8c95a4]">
                {CREW[1].role}
              </span>
            </button>
            <button type="button" onClick={() => setActive(1)} className="w-full cursor-pointer" aria-label="Select Queue">
              <CreamBlob active={active === 1} />
            </button>
          </div>

          {/* Floating center card between Cream & Blue */}
          <div className="float-slow pointer-events-auto absolute left-1/2 top-[18%] z-20 hidden w-[190px] -translate-x-1/2 -rotate-2 rounded-[14px] border border-[#e5e8ee] bg-white/95 p-2.5 shadow-[0_18px_40px_rgba(15,20,28,0.12)] backdrop-blur-sm md:block">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: current.dot }} />
              <span className="truncate text-[11px] font-semibold text-[#0f141c]">
                {current.cardTitle}
              </span>
            </div>
            <p className="mt-0.5 text-[9.5px] text-[#8c95a4]">{current.cardSub}</p>
            <div className="mt-2 h-11 rounded-[8px] border border-[#eef0f4] bg-[linear-gradient(135deg,#f6f7f9_0%,#edf1f7_100%)] p-2">
              <div className="h-1.5 w-14 rounded-full bg-[#d3dae6]" />
              <div className="mt-1.5 h-1.5 w-24 rounded-full bg-[#e3e7ef]" />
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-mono text-[9px] text-[#8c95a4]">eml_9f3a1c</span>
              <Link
                href={isLoggedIn ? "/dashboard/emails" : "/signup"}
                className="inline-flex items-center gap-1 rounded-full bg-[#0f141c] px-2.5 py-0.5 text-[9.5px] font-medium text-white"
              >
                Review <ArrowRight className="h-2.5 w-2.5" />
              </Link>
            </div>
          </div>

          {/* Spacer for floating center card on desktop */}
          <div className="hidden w-[110px] shrink-0 md:block" />

          {/* 3. Blue (Worker) */}
          <div className="relative flex w-[25%] max-w-[180px] flex-col items-center">
            <button
              type="button"
              onClick={() => setActive(2)}
              className={`blob-tag mb-1.5 hidden cursor-pointer transition-all hover:-translate-y-0.5 sm:inline-flex ${
                active === 2 ? "ring-1 ring-[#2752e7]/35" : ""
              }`}
            >
              <span className="flex items-center gap-1.5 text-[10.5px] font-semibold leading-tight text-[#0f141c]">
                <span className="h-2 w-2 rounded-full bg-[#2752e7]" />
                {CREW[2].name}
              </span>
              <span className="mt-0.5 text-[9.5px] leading-tight text-[#8c95a4]">
                {CREW[2].role}
              </span>
            </button>
            <button type="button" onClick={() => setActive(2)} className="w-full cursor-pointer" aria-label="Select Worker">
              <BlueBlob active={active === 2} />
            </button>
          </div>

          {/* 4. Sage (Hooks) */}
          <div className="relative flex w-[22%] max-w-[155px] flex-col items-center">
            <button
              type="button"
              onClick={() => setActive(3)}
              className={`blob-tag mb-0.5 hidden cursor-pointer transition-all hover:-translate-y-0.5 sm:inline-flex ${
                active === 3 ? "ring-1 ring-[#8fb070]/45" : ""
              }`}
            >
              <span className="flex items-center gap-1.5 text-[10.5px] font-semibold leading-tight text-[#0f141c]">
                <span className="h-2 w-2 rounded-full bg-[#8fb070]" />
                {CREW[3].name}
              </span>
              <span className="mt-0.5 text-[9.5px] leading-tight text-[#8c95a4]">
                {CREW[3].role}
              </span>
            </button>
            <button type="button" onClick={() => setActive(3)} className="w-full cursor-pointer" aria-label="Select Hooks">
              <SageBlob active={active === 3} />
            </button>
          </div>

          {/* Far right plant prop */}
          <div className="pointer-events-none -mr-6 hidden h-[135px] w-[96px] shrink-0 opacity-90 blur-[0.3px] lg:block">
            <PlantProp flip />
          </div>
        </div>

        {/* Switcher controls */}
        <div className="mt-1 flex items-center justify-center gap-3 pb-3">
          <button
            type="button"
            onClick={prev}
            aria-label="Previous crew member"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[#e5e8ee] bg-white text-[#667080] shadow-sm transition-colors hover:text-[#0f141c]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <div className="text-center">
            <div className="text-[10.5px] font-medium text-[#8c95a4]">Meet your email crew</div>
            <div className="mt-1 flex items-center justify-center gap-1.5">
              {CREW.map((m, idx) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setActive(idx)}
                  aria-label={`Select ${m.name}`}
                  className={`h-1.5 rounded-full transition-all ${
                    active === idx ? "w-4" : "w-1.5 bg-[#d5dbe3]"
                  }`}
                  style={active === idx ? { background: m.dot } : undefined}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={next}
            aria-label="Next crew member"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[#e5e8ee] bg-white text-[#667080] shadow-sm transition-colors hover:text-[#0f141c]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom 3-column numbered step strip (inside first viewport) */}
      <div className="relative z-10 border-t border-[#eef0f4] bg-white">
        <div className="container-page">
          <div className="grid divide-y divide-[#eef0f4] md:grid-cols-3 md:divide-x md:divide-y-0">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <a
                  key={step.num}
                  href={step.href}
                  className="group flex items-center gap-3.5 py-4 transition-colors md:px-6 md:first:pl-0 md:last:pr-0"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-[#eceff4] bg-[#f7f8fa] text-[#363d49] transition-colors group-hover:border-[#dce1e8] group-hover:bg-white">
                    <Icon className="h-4 w-4" strokeWidth={1.65} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[9.5px] font-medium text-[#8c95a4]">
                      {step.num}
                    </div>
                    <div className="text-[12.5px] font-semibold text-[#0f141c]">
                      {step.title}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-[1.4] text-[#667080]">
                      {step.desc}
                    </p>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#c2c8d2] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0f141c]" />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
