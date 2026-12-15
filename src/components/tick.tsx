"use client";

import { useEffect, useRef, useState } from "react";
import { formatCents } from "@/lib/format";

export function TickCents({ cents, testId, className = "hero-num nums" }: { cents: number; testId?: string; className?: string }) {
  const [shown, setShown] = useState(cents);
  const fromRef = useRef(cents);
  useEffect(() => {
    const from = fromRef.current;
    fromRef.current = cents;
    if (from === cents) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      if (reduce) {
        setShown(cents);
        return;
      }
      const t = Math.min(1, (now - start) / 420);
      const eased = 1 - (1 - t) * (1 - t);
      setShown(Math.round(from + (cents - from) * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [cents]);
  return <span className={className} data-testid={testId}>{formatCents(shown)}</span>;
}
