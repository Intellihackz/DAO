import { useEffect, useRef, useState } from "react";

/**
 * `value` once it rests. A change after a pause is taken at once; of the ones
 * that follow each other within `ms`, as while a key is held, only the last.
 */
export function useRested<T>(value: T, ms: number): T {
  const [rested, setRested] = useState(value);
  const changedAt = useRef(-Infinity);
  useEffect(() => {
    if (Object.is(value, rested)) return;
    const now = performance.now();
    const isQuick = now - changedAt.current < ms;
    changedAt.current = now;
    if (!isQuick) {
      setRested(value);
      return;
    }
    const rest = setTimeout(() => setRested(value), ms);
    return () => clearTimeout(rest);
  }, [value, rested, ms]);
  return rested;
}
