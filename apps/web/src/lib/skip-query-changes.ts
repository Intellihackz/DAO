import type { ShouldRevalidateFunctionArgs } from "react-router";

/**
 * For a loader that reads nothing from the query: a filter, a search or the
 * composer change the address without asking the server again, so they answer
 * at once.
 */
export function skipQueryChanges({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs): boolean {
  const onlyTheQuery =
    !formMethod &&
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.search !== nextUrl.search;
  return onlyTheQuery ? false : defaultShouldRevalidate;
}
