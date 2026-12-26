import { getUser } from "@/lib/auth.server";
import { pageMeta } from "@/lib/page-meta";
import { skipQueryChanges } from "@/lib/skip-query-changes";
import { MembersPage } from "@/members/members-page";

import type { Route } from "./+types/members";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await getUser(request);
  return { userAddress: user?.wallet?.address ?? undefined };
}

// the view's filters live in the query
export const shouldRevalidate = skipQueryChanges;

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta(
    "Members",
    "The people whose votes pick the quest winners, and the ones nominated to join them.",
    matches,
  );

export default function Members({ loaderData }: Route.ComponentProps) {
  return <MembersPage userAddress={loaderData.userAddress} />;
}
