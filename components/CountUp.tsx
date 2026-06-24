"use client";

import { useEffect, useRef, useState } from "react";

/** Animates a number counting up on mount / when the value changes. */
export default function CountUp({
  value,
  prefix = "",
  duration = 650,
  className = "",
}: {
  value: number | null;
  prefix?: string;
  duration?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (value == null) return;
    const start = performance.now();
    const from = 0;
    const to = value;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (to - from) * eased);
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [value, duration]);

  if (value == null) return <span className={className}>—</span>;
  const rounded = Math.round(display);
  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {rounded.toLocaleString()}
    </span>
  );
}
