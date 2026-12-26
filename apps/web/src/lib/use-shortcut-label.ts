import { useSyncExternalStore } from "react";

const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform);

// the platform never changes while the page is open: nothing to subscribe to
const subscribe = () => () => {};

/**
 * How a ⌘ (Ctrl) shortcut reads on this device, ⌘K or Ctrl K, ⌘↵ or Ctrl
 * Enter. Null on the server, which can't know, so the label appears once the
 * page has loaded.
 */
export function useShortcutLabel(key: "K" | "B" | "Enter"): string | null {
  return useSyncExternalStore(
    subscribe,
    () => (isApple() ? `⌘${key === "Enter" ? "↵" : key}` : `Ctrl ${key}`),
    () => null,
  );
}
