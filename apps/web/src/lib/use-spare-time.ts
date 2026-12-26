import { useEffect, useState } from "react";

/** What the page itself needs is asked for by then. */
const WAIT_MS = 1500;

/** False while the page that just opened asks for what it shows, then true: what every page can wait for starts then. */
export function useSpareTime(): boolean {
  const [hasTime, setHasTime] = useState(false);
  useEffect(() => {
    const wait = setTimeout(() => setHasTime(true), WAIT_MS);
    return () => clearTimeout(wait);
  }, []);
  return hasTime;
}
