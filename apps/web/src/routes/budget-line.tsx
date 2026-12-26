import { BudgetLinePage } from "@/dao/budget-line-page";
import { getUser } from "@/lib/auth.server";
import { itemMeta } from "@/lib/page-meta";
import { skipQueryChanges } from "@/lib/skip-query-changes";

import type { Route } from "./+types/budget-line";

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await getUser(request);
  return {
    // the line's atom, by its term ID, which the graph writes in lower case
    id: params.id.toLowerCase(),
    userAddress: user?.wallet?.address ?? undefined,
  };
}

// only the composer's params change on this page
export const shouldRevalidate = skipQueryChanges;

export const meta: Route.MetaFunction = ({ matches }) =>
  itemMeta(
    "Budget line",
    "What it pays for, who proposed it, and the part of the budget its support asks for.",
    matches,
  );

export default function BudgetLine({ loaderData }: Route.ComponentProps) {
  return (
    <BudgetLinePage id={loaderData.id} userAddress={loaderData.userAddress} />
  );
}
