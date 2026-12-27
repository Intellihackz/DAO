import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import { holdInSight } from "@/lib/hold-in-sight";

import { HEIGHTS, type Height } from "./sky-scenes";

/** How long a scroll to a part of the page takes, at most: what it passes on the way isn't where one looks from. */
const ON_THE_WAY = 900;

/** The part of the page about a height. */
export const heightId = (height: Height) => `home-${height}`;

/**
 * The height one looks from. Beside the page, the sky follows the part one
 * reads, and picking a height goes to its part, and stays there while the page
 * loads. Above it, as on a phone, the two are apart: picking a height moves the
 * sky alone.
 */
export function useHeight(sky: RefObject<HTMLElement | null>): {
  height: Height;
  pick: (height: Height) => void;
} {
  const [height, setHeight] = useState<Height>("you");
  /** Lets go of the part that was picked, while the page is held on it. */
  const release = useRef<(() => void) | null>(null);
  const letGo = useCallback(() => {
    release.current?.();
    release.current = null;
  }, []);
  /** When one is there, at the latest. */
  const arrivesBy = useRef(0);
  const isBeside = useCallback(
    () => !!sky.current && getComputedStyle(sky.current).position === "sticky",
    [sky],
  );

  useEffect(() => {
    const parts = HEIGHTS.flatMap((each) => {
      const part = document.getElementById(heightId(each));
      return part ? [{ each, part }] : [];
    });
    const read = () => {
      if (!isBeside()) return;
      if (Date.now() < arrivesBy.current && release.current) return;
      // one moves with the scrollbar, which says nothing else
      letGo();
      const isAtEnd =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      // the last part that starts above the middle of the screen, and the last of all at the end
      const above = parts.filter(
        ({ part }) =>
          part.getBoundingClientRect().top < window.innerHeight * 0.45,
      );
      setHeight((isAtEnd ? parts : above).at(-1)?.each ?? "you");
    };
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      letGo();
    };
  }, [isBeside, letGo]);

  const pick = useCallback(
    (next: Height) => {
      setHeight(next);
      letGo();
      if (!isBeside()) return;
      const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const behavior = isStill ? "auto" : "smooth";
      const bring = () => {
        arrivesBy.current = Date.now() + ON_THE_WAY;
        if (next === "you") window.scrollTo({ top: 0, behavior });
        else
          document
            .getElementById(heightId(next))
            ?.scrollIntoView({ block: "start", behavior });
      };
      // what loads on the way pushes the part further down
      release.current = holdInSight(document.body, bring, letGo);
    },
    [isBeside, letGo],
  );
  return { height, pick };
}
