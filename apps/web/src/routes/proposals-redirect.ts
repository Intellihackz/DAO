import { redirect } from "react-router";

import type { Route } from "./+types/proposals-redirect";

/**
 * Proposals are the first stage of the quests now. A link to the page they
 * had lands on them in the view, with the rest of its query kept.
 */
export function loader({ url }: Route.LoaderArgs) {
  const query = new URLSearchParams(url.search);
  query.set("stage", "proposed");
  return redirect(`/quests?${query.toString()}`, 301);
}
