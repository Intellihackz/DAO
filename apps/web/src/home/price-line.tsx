import { useState, type PointerEvent, type ReactNode } from "react";

import type { PricePoint } from "@intuition-box/core/intuition/pulse";

const WIDTH = 300;
const HEIGHT = 56;
/** Room for the line's own width at its highest and lowest. */
const EDGE = 3;

export interface PriceLineProps {
  /** The oldest first. */
  prices: readonly PricePoint[];
  label: string;
  /** The figure above it, for the moment one points at, and for the last one without. */
  children: (price: PricePoint, isLast: boolean) => ReactNode;
}

/** A price over time, as a line. Pointing along it reads each moment in the figure above. */
export function PriceLine({ prices, label, children }: PriceLineProps) {
  const [pointed, setPointed] = useState<number | null>(null);
  const last = prices.length - 1;
  const at = Math.min(pointed ?? last, last);
  const values = prices.map(({ usd }) => usd);
  const low = Math.min(...values);
  const range = Math.max(...values) - low || 1;
  const x = (i: number) => (i / Math.max(1, last)) * WIDTH;
  const y = (usd: number) =>
    HEIGHT - EDGE - ((usd - low) / range) * (HEIGHT - 2 * EDGE);
  const line = prices
    .map(
      ({ usd }, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(usd).toFixed(1)}`,
    )
    .join("");
  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const part = (e.clientX - box.left) / box.width;
    setPointed(Math.min(last, Math.max(0, Math.round(part * last))));
  };
  return (
    <>
      {children(prices[at], at === last)}
      <div
        role="img"
        aria-label={label}
        className="relative mt-auto h-14 pt-0 text-success"
        onPointerMove={handleMove}
        onPointerLeave={() => setPointed(null)}
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="size-full overflow-visible"
          aria-hidden
        >
          <path
            d={`${line}L${WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`}
            fill="currentColor"
            opacity={0.1}
          />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          aria-hidden
          className="absolute size-2 -translate-1/2 rounded-full bg-current ring-2 ring-surface"
          // computed at runtime, so an inline style (CLAUDE.md)
          style={{
            left: `${(x(at) / WIDTH) * 100}%`,
            top: `${(y(prices[at].usd) / HEIGHT) * 100}%`,
          }}
        />
      </div>
    </>
  );
}
