/** The event the list of shortcuts listens for, so a button anywhere can open it. */
export const SHORTCUTS_EVENT = "shortcuts:open";

/** Opens the list of shortcuts, as `?` does. */
export function openShortcuts() {
  window.dispatchEvent(new Event(SHORTCUTS_EVENT));
}
