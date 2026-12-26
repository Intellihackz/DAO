import { useEffect, useState } from "react";
import { useNavigation } from "react-router";

import { Progress } from "@waveso/ui/progress";

import { useMediaQuery } from "@/lib/use-media-query";

/** A page that comes sooner needs no sign. */
const SOON_MS = 200;
/** How often it moves, as long as Wave UI's bar takes to get there. */
const STEP_MS = 150;
/** Time for it to fill and fade once the page is there. */
const LEAVE_MS = 600;

/** How much of it is filled after a while: fast at first, then slower, and never all, since nobody knows when the page comes. */
const partAfter = (ms: number) => 90 * (1 - Math.exp(-ms / 3000));

/**
 * The thin line at the top of the screen while the next page is read, when
 * that takes longer than a moment. The page before stays in use meanwhile, so
 * without it a link, or G and a letter, seems to do nothing.
 */
export function LoadingBar() {
  const isLoading = useNavigation().state !== "idle";
  const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
  /** Of a hundred; 0 while it doesn't show. */
  const [part, setPart] = useState(0);
  const [wasLoading, setWasLoading] = useState(isLoading);
  if (wasLoading !== isLoading) {
    setWasLoading(isLoading);
    // one that starts while the last one fades starts over
    if (isLoading) setPart(0);
  }

  useEffect(() => {
    if (!isLoading) {
      const leave = setTimeout(() => setPart(0), LEAVE_MS);
      return () => clearTimeout(leave);
    }
    let step: ReturnType<typeof setInterval> | undefined;
    const soon = setTimeout(() => {
      const start = performance.now() - STEP_MS;
      const move = () => setPart(partAfter(performance.now() - start));
      move();
      step = setInterval(move, STEP_MS);
    }, SOON_MS);
    return () => {
      clearTimeout(soon);
      clearInterval(step);
    };
  }, [isLoading]);

  const isShown = part > 0;
  return (
    <>
      <p role="status" className="sr-only">
        {isShown && isLoading && "Loading the page…"}
      </p>
      {isShown && (
        <Progress
          // said above: how much is filled is no figure to read out
          aria-hidden
          value={isStill || !isLoading ? 100 : part}
          className={`pointer-events-none fixed inset-x-0 top-0 z-50 transition-opacity duration-(--duration-lg) **:data-[slot=progress-track]:h-0.5 **:data-[slot=progress-track]:rounded-none **:data-[slot=progress-track]:bg-transparent ${isLoading ? "" : "opacity-0 delay-(--duration-lg)"}`}
        />
      )}
    </>
  );
}
