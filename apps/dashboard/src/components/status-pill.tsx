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
      "border-[#f8a351]/40 bg-[#f8a351]/10 text-[#f8a351] shadow-[0_0_12px_rgba(248,163,81,0.2)]",
    dot: "bg-[#f8a351] pulse-dot",
    label: "QUEUED",
  },
  sent: {
    badge:
      "border-[#4ade80]/35 bg-[#4ade80]/10 text-[#4ade80] shadow-[0_0_14px_rgba(74,222,128,0.2)]",
    dot: "bg-[#4ade80]",
    label: "SENT",
  },
  delivered: {
    badge:
      "border-[#5cc2e6]/45 bg-[#5cc2e6]/12 text-[#5cc2e6] shadow-[0_0_14px_rgba(92,194,230,0.22)]",
    dot: "bg-[#5cc2e6]",
    label: "DELIVERED",
  },
  bounced: {
    badge:
      "border-[#f85e34]/45 bg-[#f85e34]/12 text-[#f85e34] shadow-[0_0_14px_rgba(248,94,52,0.22)]",
    dot: "bg-[#f85e34]",
    label: "BOUNCED",
  },
  complained: {
    badge:
      "border-[#bd6623]/50 bg-[#bd6623]/14 text-[#f8a351] shadow-[0_0_14px_rgba(189,102,35,0.22)]",
    dot: "bg-[#bd6623]",
    label: "COMPLAINED",
  },
  failed: {
    badge:
      "border-[#ce1f1a]/55 bg-[#ce1f1a]/14 text-[#ff867c] shadow-[0_0_16px_rgba(206,31,26,0.28)]",
    dot: "bg-[#ce1f1a]",
    label: "FAILED",
  },
  suppressed: {
    badge:
      "border-[#eee3d1]/30 bg-[#eee3d1]/[0.07] text-[#eee3d1] shadow-[0_0_12px_rgba(238,227,209,0.12)]",
    dot: "bg-[#eee3d1]/80",
    label: "SUPPRESSED",
  },
};

export function StatusPill({ status }: { status: EmailStatusType | string }) {
  const style =
    STATUS_STYLES[status as EmailStatusType] ?? STATUS_STYLES.queued;

  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-[0.14em] transition-all duration-300 ${style.badge}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${style.dot}`}
      />
      {style.label}
    </span>
  );
}

export function LivePulseDot({ label = "LIVE" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 border border-[#4ade80]/30 bg-[#4ade80]/[0.08] px-2.5 py-1 font-mono text-[9.5px] font-bold tracking-[0.14em] text-[#4ade80]">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4ade80] opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4ade80]" />
      </span>
      {label}
    </span>
  );
}
