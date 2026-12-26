/** What the app reads and writes in the browser's storage. */
export type BrowserStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** This browser's storage, or nothing on the server and where storage is refused. */
export function browserStore(): BrowserStore | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
