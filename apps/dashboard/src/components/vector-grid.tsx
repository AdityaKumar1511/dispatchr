"use client";

import { useEffect, useRef } from "react";

interface GridPoint {
  x: number;
  y: number;
  waveX: number;
  waveY: number;
  cx: number;
  cy: number;
  vx: number;
  vy: number;
}

interface VectorGridProps {
  color?: string;
  breaks?: number;
  xGap?: number;
  breakScale?: number;
  className?: string;
  interactive?: boolean;
}

export function VectorGrid({
  color = "rgba(238, 227, 209, 0.075)",
  breaks = 4,
  xGap = 36,
  breakScale = 10,
  className = "",
  interactive = true,
}: VectorGridProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const isDesktop = () => window.innerWidth >= 1025;

    let width = 0;
    let height = 0;
    let lines: GridPoint[][] = [];
    let rafId = 0;
    let isInView = true;
    let startTime = performance.now();

    const mouse = {
      x: -9999,
      y: -9999,
      lx: -9999,
      ly: -9999,
      sx: -9999,
      sy: -9999,
      vs: 0,
      angle: 0,
      inBounds: false,
    };

    const buildGrid = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || window.innerWidth;
      height = rect.height || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0.5, 0.5);

      lines = [];
      const desktop = isDesktop();
      const gap = xGap * (desktop ? 1 : 0.78);
      const segHeight = height / breaks;
      const maxX = width + 180;
      const rows = Math.ceil((height + 30) / 22);

      let cursorX = -180;
      while (cursorX < maxX) {
        const line: GridPoint[] = [];
        const lineIndex = lines.length;
        let px = cursorX;
        let py = -15;
        let slope = 0.25;
        let nextBreak =
          segHeight + Math.sin(lineIndex / breakScale) * (desktop ? 180 : 90);

        for (let r = 0; r <= rows; r++) {
          const pt: GridPoint = {
            x: px,
            y: py,
            waveX: 0,
            waveY: 0,
            cx: 0,
            cy: 0,
            vx: 0,
            vy: 0,
          };
          const ny = py + 22;
          if (ny >= nextBreak) {
            nextBreak += segHeight;
            slope *= 0.25 * Math.cos((lineIndex + r) / 10) - 1;
          }
          px = slope * (ny - py) + px;
          py = ny;
          line.push(pt);
        }

        cursorX +=
          gap * 0.55 + Math.abs(Math.sin(lineIndex / 10) * gap * 1.15);
        lines.push(line);
      }
    };

    const updatePoints = (elapsed: number) => {
      const desktop = isDesktop();
      const diag = Math.hypot(width, height);

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        for (let j = 0; j < line.length; j++) {
          const p = line[j];
          if (!p) continue;
          p.waveX = 28 * Math.cos(0.002 * (p.x + 0.012 * elapsed));
          p.waveY = 14 * Math.sin(0.0015 * (p.y + 0.005 * elapsed));

          if (interactive && mouse.inBounds) {
            const dx = p.x - mouse.sx;
            const dy = p.y - mouse.sy;
            const dist = Math.hypot(dx, dy);
            const radius = Math.max(diag * (desktop ? 0.11 : 0.18), mouse.vs);
            if (dist < radius && radius > 0) {
              const force = 1 - dist / radius;
              p.vx +=
                Math.cos(mouse.angle) * force * radius * mouse.vs * 0.0009;
              p.vy +=
                Math.sin(mouse.angle) * force * radius * mouse.vs * 0.0009;
            }
          }

          p.vx += 0.014 * -p.cx;
          p.vy += 0.014 * -p.cy;
          p.vx *= 0.85;
          p.vy *= 0.85;
          p.cx = Math.max(-90, Math.min(90, p.cx + p.vx * 2));
          p.cy = Math.max(-90, Math.min(90, p.cy + p.vy * 2));
        }
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.beginPath();
      ctx.lineWidth = 1;
      ctx.strokeStyle = color;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line || line.length === 0) continue;
        const p0 = line[0];
        if (!p0) continue;
        ctx.moveTo(
          Math.round((p0.x + p0.waveX) * 10) / 10,
          Math.round((p0.y + p0.waveY) * 10) / 10,
        );
        for (let j = 1; j < line.length; j++) {
          const p = line[j];
          if (!p) continue;
          const isLast = j === line.length - 1;
          const px = p.x + p.waveX + (isLast ? 0 : p.cx);
          const py = p.y + p.waveY + (isLast ? 0 : p.cy);
          ctx.lineTo(Math.round(px * 10) / 10, Math.round(py * 10) / 10);
        }
      }

      ctx.stroke();
    };

    const tick = (now: number) => {
      if (!isInView) {
        rafId = 0;
        return;
      }

      if (interactive) {
        mouse.sx += (mouse.x - mouse.sx) * 0.1;
        mouse.sy += (mouse.y - mouse.sy) * 0.1;
        const dx = mouse.x - mouse.lx;
        const dy = mouse.y - mouse.ly;
        const vel = Math.hypot(dx, dy);
        mouse.vs += (vel - mouse.vs) * 0.1;
        mouse.vs = Math.min(140, mouse.vs);
        mouse.lx = mouse.x;
        mouse.ly = mouse.y;
        mouse.angle = Math.atan2(dy, dx);
      }

      updatePoints(now - startTime);
      draw();
      rafId = requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const rx = e.clientX - rect.left;
      const ry = e.clientY - rect.top;
      if (rx < 0 || ry < 0 || rx > rect.width || ry > rect.height) {
        mouse.inBounds = false;
        return;
      }
      mouse.x = rx;
      mouse.y = ry;
      if (!mouse.inBounds) {
        mouse.inBounds = true;
        mouse.sx = rx;
        mouse.sy = ry;
        mouse.lx = rx;
        mouse.ly = ry;
      }
    };

    const onLeave = () => {
      mouse.inBounds = false;
    };

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        buildGrid();
        if (reducedMotion) {
          updatePoints(0);
          draw();
        }
      }, 140);
    };

    buildGrid();
    updatePoints(0);
    draw();

    let observer: IntersectionObserver | null = null;
    if (!reducedMotion) {
      if (typeof IntersectionObserver !== "undefined") {
        observer = new IntersectionObserver(
          ([entry]) => {
            isInView = entry?.isIntersecting ?? true;
            if (isInView && !rafId) {
              startTime = performance.now();
              rafId = requestAnimationFrame(tick);
            }
          },
          { threshold: 0 },
        );
        observer.observe(canvas);
      }
      rafId = requestAnimationFrame(tick);
      if (interactive) {
        window.addEventListener("pointermove", onPointerMove, { passive: true });
        document.addEventListener("mouseleave", onLeave);
      }
    }

    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (resizeTimer) clearTimeout(resizeTimer);
      observer?.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [color, breaks, xGap, breakScale, interactive]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        display: "block",
      }}
    />
  );
}
