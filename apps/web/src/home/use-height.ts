import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import { HEIGHTS, type Height } from "./sky-scenes";

/** How long a scroll to a part of the page takes, at most: what it passes on the way isn't where one looks from. */
const ON_THE_WAY = 900;

/** The part of the page about a height. */
export const heightId = (height: Height) => `home-${height}`;

/**
 * The height one looks from. Beside the page, the sky follows the part one
 * reads, and picking a height goes to its part. Above it, as on a phone, the
 * two are apart: picking a height moves the sky alone.
 */
export function useHeight(sky: RefObject<HTMLElement | null>): {
  height: Height;
  pick: (height: Height) => void;
} {
  const [height, setHeight] = useState<Height>("you");
  const settled = useRef(0);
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
      if (!isBeside() || Date.now() < settled.current) return;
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
    };
  }, [isBeside]);

  const pick = useCallback(
    (next: Height) => {
      setHeight(next);
      if (!isBeside()) return;
      settled.current = Date.now() + ON_THE_WAY;
      const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (next === "you")
        window.scrollTo({ top: 0, behavior: isStill ? "auto" : "smooth" });
      else
        document.getElementById(heightId(next))?.scrollIntoView({
          block: "start",
          behavior: isStill ? "auto" : "smooth",
        });
    },
    [isBeside],
  );
  return { height, pick };
}
