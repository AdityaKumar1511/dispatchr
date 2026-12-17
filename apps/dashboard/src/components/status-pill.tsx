"use client";

export type EmailStatusType =
  | "queued"
  | "sent"
  | "delivered"
  | "bounced"
  | "complained"
  | "failed"
  | "suppressed";

const STATUS_STYLES: Record<
  EmailStatusType,
  { badge: string; dot: string; label: string }
> = {
  queued: {
    badge:
      "border-amber-400/35 bg-amber-500/10 text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.18)]",
    dot: "bg-amber-400 animate-status-pulse",
    label: "QUEUED",
  },
  sent: {
    badge:
      "border-emerald-400/40 bg-emerald-500/10 text-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.22)]",
    dot: "bg-emerald-400",
    label: "SENT",
  },
  delivered: {
    badge:
      "border-teal-400/45 bg-teal-500/15 text-teal-200 shadow-[0_0_16px_rgba(45,212,191,0.26)]",
    dot: "bg-teal-300",
    label: "DELIVERED",
  },
  bounced: {
    badge:
      "border-rose-400/40 bg-rose-500/10 text-rose-300 shadow-[0_0_14px_rgba(244,63,94,0.22)]",
    dot: "bg-rose-400",
    label: "BOUNCED",
  },
  complained: {
    badge:
      "border-orange-400/40 bg-orange-500/10 text-orange-300 shadow-[0_0_14px_rgba(251,146,60,0.2)]",
    dot: "bg-orange-400",
    label: "COMPLAINED",
  },
  failed: {
    badge:
      "border-red-400/45 bg-red-500/12 text-red-300 shadow-[0_0_14px_rgba(248,113,113,0.24)]",
    dot: "bg-red-400",
    label: "FAILED",
  },
  suppressed: {
    badge:
      "border-violet-400/40 bg-violet-500/10 text-violet-300 shadow-[0_0_14px_rgba(167,139,250,0.22)]",
    dot: "bg-violet-400",
    label: "SUPPRESSED",
  },
};

export function StatusPill({ status }: { status: EmailStatusType | string }) {
  const style =
    STATUS_STYLES[status as EmailStatusType] ?? STATUS_STYLES.queued;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-medium tracking-[0.12em] transition-all duration-300 ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function LivePulseDot({ label = "LIVE" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded border border-emerald-500/25 bg-emerald-500/[0.08] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-emerald-300">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
      </span>
      {label}
    </span>
  );
}
