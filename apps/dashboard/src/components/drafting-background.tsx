"use client";

import { VectorGrid } from "./vector-grid";

export function DraftingBackground() {
  return (
    <div className="drafting-bg" aria-hidden="true">
      <VectorGrid
        color="rgba(238, 227, 209, 0.065)"
        breaks={4}
        xGap={38}
        interactive
      />
      <div
        className="pointer-events-none absolute -top-40 right-[-10%] h-[520px] w-[520px] rounded-full opacity-35 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(248, 94, 52, 0.14) 0%, rgba(118, 0, 0, 0.06) 45%, transparent 72%)",
        }}
      />
      <div className="drafting-grain" />
    </div>
  );
}
