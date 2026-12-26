import { ErrorPage } from "@/components/error-page";
import { getUser } from "@/lib/auth.server";
import { itemMeta } from "@/lib/page-meta";
import { skipQueryChanges } from "@/lib/skip-query-changes";
import { QuestPage } from "@/quests/quest-page";

import type { Route } from "./+types/quest";

export async function loader({ request, params }: Route.LoaderArgs) {
  // open to everyone: the wallet, if one is connected, shows the visitor's own stakes
  const user = await getUser(request);
  return {
    // the quest's atom, by its term ID, which the graph writes in lower case
    id: params.id.toLowerCase(),
    userAddress: user?.wallet?.address ?? undefined,
  };
}

// the perspective of the vote and the composer live in the query
export const shouldRevalidate = skipQueryChanges;

export const meta: Route.MetaFunction = ({ matches }) =>
  itemMeta(
    "Quest",
    "Its brief, the entries and the vote on them, and who won, on the Intuition graph.",
    matches,
  );

export default function Quest({ loaderData }: Route.ComponentProps) {
  return <QuestPage id={loaderData.id} userAddress={loaderData.userAddress} />;
}

export function ErrorBoundary() {
  return <ErrorPage routeName="quests/$id" />;
}
