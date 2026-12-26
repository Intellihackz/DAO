import { useEffect, type RefObject } from "react";
import { useLocation } from "react-router";

/** What tells that the reader moves the page. */
const MOVES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/** The visits on which the reader moved, by their key: coming back to one is the router's, which remembers where they were. */
const movedOn = new Set<string>();

/**
 * Brings the section the address names into sight, and keeps it there while
 * what stands above it loads and grows, until the reader moves. The router
 * looks for it once, before the page has it.
 */
export function useArrival(content: RefObject<HTMLElement | null>) {
  // a new key with each press of a link, to the same section too
  const { hash, key } = useLocation();
  useEffect(() => {
    if (!hash || movedOn.has(key) || !content.current) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    target.scrollIntoView();
    if (!("ResizeObserver" in window)) return;
    const observer = new ResizeObserver(() => target.scrollIntoView());
    const release = () => {
      observer.disconnect();
      for (const move of MOVES) window.removeEventListener(move, handleMove);
    };
    const handleMove = () => {
      movedOn.add(key);
      release();
    };
    observer.observe(content.current);
    for (const move of MOVES)
      window.addEventListener(move, handleMove, { passive: true });
    return release;
  }, [hash, key, content]);
}
