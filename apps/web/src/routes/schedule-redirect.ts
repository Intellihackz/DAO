import { redirect } from "react-router";

import { isTermId } from "@/quests/use-quests";

import type { Route } from "./+types/schedule-redirect";

/**
 * A quest is scheduled on its own page now (ADR 0171). A link to the page
 * that did it lands on the quest it named, or on the proposals to pick from.
 */
export function loader({ url }: Route.LoaderArgs) {
  const quest = new URLSearchParams(url.search).get("quest");
  return redirect(
    isTermId(quest) ? `/quests/${quest}` : "/quests?stage=proposed",
    301,
  );
}
