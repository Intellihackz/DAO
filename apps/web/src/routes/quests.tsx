import { getUser } from "@/lib/auth.server";
import { pageMeta } from "@/lib/page-meta";
import { skipQueryChanges } from "@/lib/skip-query-changes";
import { QuestsPage } from "@/quests/quests-page";

import type { Route } from "./+types/quests";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await getUser(request);
  return { userAddress: user?.wallet?.address ?? undefined };
}

// the view's filters live in the query
export const shouldRevalidate = skipQueryChanges;

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta(
    "Quests",
    "One quest every week. Members take it on, and the community picks the winners and splits the reward, on the Intuition graph.",
    matches,
  );

// Data comes from the Intuition V2 indexer via src/intuition (react-query);
// the QueryClientProvider is supplied by the root layout.
export default function Quests({ loaderData }: Route.ComponentProps) {
  return <QuestsPage userAddress={loaderData.userAddress} />;
}
