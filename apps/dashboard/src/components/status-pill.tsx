"use client";

export type EmailStatusType =
  | "queued"
  | "sent"
  | "delivered"
  | "bounced"
  | "complained"
  | "failed"
  | "suppressed"
  | "canceled";

const STATUS_STYLES: Record<EmailStatusType, { dot: string; text: string; bg: string; border: string; label: string }> = {
  queued:     { dot: "bg-[var(--warning)]", text: "text-[#e7bf74]", bg: "bg-[rgba(229,162,61,0.10)]", border: "border-[rgba(229,162,61,0.28)]", label: "Queued" },
  sent:       { dot: "bg-[var(--success)]", text: "text-[#7dd9af]", bg: "bg-[rgba(70,196,138,0.10)]", border: "border-[rgba(70,196,138,0.28)]", label: "Sent" },
  delivered:  { dot: "bg-[var(--success)]", text: "text-[#7dd9af]", bg: "bg-[rgba(70,196,138,0.10)]", border: "border-[rgba(70,196,138,0.28)]", label: "Delivered" },
  bounced:    { dot: "bg-[var(--danger)]",  text: "text-[#f08a8a]", bg: "bg-[rgba(224,98,98,0.10)]",  border: "border-[rgba(224,98,98,0.28)]",  label: "Bounced" },
  complained: { dot: "bg-[var(--danger)]",  text: "text-[#f08a8a]", bg: "bg-[rgba(224,98,98,0.10)]",  border: "border-[rgba(224,98,98,0.28)]",  label: "Complained" },
  failed:     { dot: "bg-[var(--danger)]",  text: "text-[#f08a8a]", bg: "bg-[rgba(224,98,98,0.10)]",  border: "border-[rgba(224,98,98,0.28)]",  label: "Failed" },
  suppressed: { dot: "bg-[#a0a0a0]",         text: "text-[#cfcfcf]", bg: "bg-[rgba(255,255,255,0.06)]", border: "border-[rgba(255,255,255,0.14)]", label: "Suppressed" },
  canceled:   { dot: "bg-[#8a8a8a]",         text: "text-[#d2d2d2]", bg: "bg-[rgba(255,255,255,0.05)]", border: "border-[rgba(255,255,255,0.12)]", label: "Canceled" },
};

export function StatusPill({ status, scheduled }: { status: EmailStatusType | string; scheduled?: boolean }) {
  const base = STATUS_STYLES[(status as EmailStatusType)] ?? {
    dot: "bg-[#888]",
    text: "text-[#cfcfcf]",
    bg: "bg-[rgba(255,255,255,0.06)]",
    border: "border-[rgba(255,255,255,0.14)]",
    label: String(status),
  };
  const style = scheduled && status === "queued" ? { ...base, label: "Scheduled" } : base;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-5 transition-colors duration-200 ${style.bg} ${style.border} ${style.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function LiveDot({ label = "Live" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success)] opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--success)]" />
      </span>
      {label}
    </span>
  );
}
