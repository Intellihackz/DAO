/** What tells that the reader moves the page. */
const MOVES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * Brings a part of the page into sight, and brings it back each time `content`
 * changes size, since what stands above it loads and grows, until the reader
 * moves. Gives back what lets go of it.
 */
export function holdInSight(
  content: Element,
  bring: () => void,
  onMove?: () => void,
): () => void {
  bring();
  if (!("ResizeObserver" in window)) return () => {};
  const observer = new ResizeObserver(bring);
  const release = () => {
    observer.disconnect();
    for (const move of MOVES) window.removeEventListener(move, handleMove);
  };
  const handleMove = () => {
    release();
    onMove?.();
  };
  observer.observe(content);
  for (const move of MOVES)
    window.addEventListener(move, handleMove, { passive: true });
  return release;
}
