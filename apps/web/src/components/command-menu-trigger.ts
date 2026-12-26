/** The event the command menu listens for, so a button anywhere can open it. */
export const COMMAND_MENU_EVENT = "command-menu:open";

/** Opens the command menu, as ⌘K does. */
export function openCommandMenu() {
  window.dispatchEvent(new Event(COMMAND_MENU_EVENT));
}
