import { Suspense, type ReactNode } from "react";
import { Await } from "react-router";

export interface StreamedProps<T> {
  /** What the server sends once the page is on its way. */
  read: Promise<T | null>;
  /** What holds its place until then. */
  fallback: ReactNode;
  /** Given null when it couldn't be read, or when the connection went before it came. */
  children: (read: T | null) => ReactNode;
}

/** A part of a page the server sends after the rest. One that never comes costs its own part, and never the page. */
export function Streamed<T>({ read, fallback, children }: StreamedProps<T>) {
  return (
    <Suspense fallback={fallback}>
      <Await resolve={read} errorElement={children(null)}>
        {children}
      </Await>
    </Suspense>
  );
}
