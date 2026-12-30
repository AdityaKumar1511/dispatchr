"use client";

export type EmailStatusType =
  | "queued"
  | "sent"
  | "delivered"
  | "bounced"
  | "complained"
  | "failed"
  | "suppressed"
  | "canceled"
  | "uncertain";

const STATUS_STYLES: Record<EmailStatusType, { dot: string; text: string; bg: string; border: string; label: string }> = {
  queued:     { dot: "bg-[#c08322]", text: "text-[#7d500d]", bg: "bg-[rgba(196,132,29,0.14)]", border: "border-[rgba(196,132,29,0.28)]", label: "Queued" },
  sent:       { dot: "bg-[var(--success)]", text: "text-[#225c42]", bg: "bg-[rgba(47,122,89,0.12)]", border: "border-[rgba(47,122,89,0.26)]", label: "Sent" },
  delivered:  { dot: "bg-[var(--success)]", text: "text-[#225c42]", bg: "bg-[rgba(47,122,89,0.12)]", border: "border-[rgba(47,122,89,0.26)]", label: "Delivered" },
  bounced:    { dot: "bg-[var(--danger)]",  text: "text-[#8e2828]", bg: "bg-[rgba(176,58,58,0.10)]",  border: "border-[rgba(176,58,58,0.25)]",  label: "Bounced" },
  complained: { dot: "bg-[var(--danger)]",  text: "text-[#8e2828]", bg: "bg-[rgba(176,58,58,0.10)]",  border: "border-[rgba(176,58,58,0.25)]",  label: "Complained" },
  failed:     { dot: "bg-[var(--danger)]",  text: "text-[#8e2828]", bg: "bg-[rgba(176,58,58,0.10)]",  border: "border-[rgba(176,58,58,0.25)]",  label: "Failed" },
  suppressed: { dot: "bg-[#76787d]",        text: "text-[#4a4c51]", bg: "bg-black/[0.06]",            border: "border-black/[0.12]",            label: "Suppressed" },
  canceled:   { dot: "bg-[#8a8d92]",        text: "text-[#585a5f]", bg: "bg-black/[0.05]",            border: "border-black/[0.10]",            label: "Canceled" },
  uncertain:  { dot: "bg-[#d97706]",        text: "text-[#92400e]", bg: "bg-[rgba(217,119,6,0.12)]",  border: "border-[rgba(217,119,6,0.32)]",  label: "Uncertain" },
};

export function StatusPill({ status, scheduled }: { status: EmailStatusType | string; scheduled?: boolean }) {
  const base = STATUS_STYLES[(status as EmailStatusType)] ?? {
    dot: "bg-[#76787d]",
    text: "text-[#4a4c51]",
    bg: "bg-black/[0.06]",
    border: "border-black/[0.12]",
    label: String(status),
  };
  const style = scheduled && status === "queued" ? { ...base, label: "Scheduled" } : base;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-medium leading-4 transition-colors duration-200 ${style.bg} ${style.border} ${style.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function LiveDot({ label = "Live" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success)] opacity-60" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
      </span>
      {label}
    </span>
  );
}
