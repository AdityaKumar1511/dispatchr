"use client";

import { useEffect, useState } from "react";

export function RelativeTime({ value, className }: { value: string; className?: string }) {
  const [label, setLabel] = useState<string>("");

  useEffect(() => {
    function format() {
      const diffSec = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
      if (diffSec < 60) return "just now";
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin} min ago`;
      const diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return `${diffHr} hr ago`;
      const diffDay = Math.floor(diffHr / 24);
      if (diffDay < 30) return `${diffDay} day${diffDay === 1 ? "" : "s"} ago`;
      return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }
    setLabel(format());
    const t = setInterval(() => setLabel(format()), 30000);
    return () => clearInterval(t);
  }, [value]);

  const full = new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <time
      dateTime={value}
      title={full}
      className={className ?? "text-[13px] text-[var(--text-muted)]"}
      suppressHydrationWarning
    >
      {label || "—"}
    </time>
  );
}
