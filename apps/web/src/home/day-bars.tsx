import { useState, type ReactNode } from "react";

import type { PulseDay } from "@intuition-box/core/intuition/pulse";

import { cn } from "@/lib/misc";

export interface DayBarsProps {
  /** The oldest first. The last one is today, which isn't over. */
  days: readonly PulseDay[];
  /** What the bars count, for who doesn't see them. */
  label: string;
  /** The figure above them, for the day one points at, and for today without one. */
  children: (day: PulseDay, isToday: boolean) => ReactNode;
}

/** How much there was of something each day, as bars. Pointing at one reads it in the figure above. */
export function DayBars({ days, label, children }: DayBarsProps) {
  const [pointed, setPointed] = useState<number | null>(null);
  const last = days.length - 1;
  const at = pointed ?? last;
  const most = Math.max(1, ...days.map(({ stakes }) => stakes));
  return (
    <>
      {children(days[at], at === last)}
      <ul
        aria-label={label}
        className="mt-auto flex h-14 items-end pt-3"
        onPointerLeave={() => setPointed(null)}
      >
        {days.map(({ day, stakes }, i) => (
          // the whole height answers, not the bar alone
          <li
            key={day}
            className="flex h-full flex-1 items-end px-px"
            onPointerEnter={() => setPointed(i)}
          >
            <span
              className={cn(
                "min-h-0.5 w-full rounded-t-sm motion-color",
                i === at ? "bg-primary" : "bg-neutral",
              )}
              // computed at runtime, so an inline style (CLAUDE.md)
              style={{ height: `${(stakes / most) * 100}%` }}
            />
            <span className="sr-only">
              {day}, {stakes}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
