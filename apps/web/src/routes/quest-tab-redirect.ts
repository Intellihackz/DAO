import { data, redirect } from "react-router";

import type { Route } from "./+types/quest-tab-redirect";

/** The section of the page that holds what each tab showed. */
const SECTION: Record<string, string> = {
  overview: "",
  details: "",
  vote: "#entries",
  activity: "#activity",
};

/**
 * A quest had four tabs, each with its address. A link to one, shared in
 * Discord or kept in the docs, lands on its section of the quest's page, with
 * its query kept.
 */
export function loader({ params, url }: Route.LoaderArgs) {
  const section = SECTION[params.tab];
  if (section === undefined)
    throw data("No such page of a quest", { status: 404 });
  return redirect(`/quests/${params.id}${url.search}${section}`, 301);
}
