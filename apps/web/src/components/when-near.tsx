import { useEffect, useRef, useState, type ReactNode } from "react";

export interface WhenNearProps {
  children: ReactNode;
  /** What holds its place until then. */
  fallback: ReactNode;
}

/** How far below the screen a part starts to be read. */
const MARGIN = "600px";

/** Its children once the reader comes near them, so a long page doesn't read all of itself at once. */
export function WhenNear({ children, fallback }: WhenNearProps) {
  const place = useRef<HTMLDivElement>(null);
  // a browser that can't tell shows everything
  const [isNear, setIsNear] = useState(
    () => typeof window !== "undefined" && !("IntersectionObserver" in window),
  );
  useEffect(() => {
    if (!place.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsNear(true);
      },
      { rootMargin: MARGIN },
    );
    observer.observe(place.current);
    return () => observer.disconnect();
  }, []);
  return isNear ? children : <div ref={place}>{fallback}</div>;
}
