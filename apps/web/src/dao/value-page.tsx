import { Skeleton } from "@waveso/ui/skeleton";

import { ItemProperty } from "@/components/item-page";
import { pct } from "@/voting/ranking";

import { ClaimPage } from "./claim-page";
import { useValues } from "./use-claim-items";

export interface ValuePageProps {
  /** The value's atom, by its term ID. */
  id: string;
  userAddress?: string;
}

/** One value, with the members' vote on it beside everyone's stakes. */
export function ValuePage({ id, userAddress }: ValuePageProps) {
  const { items, claims, standings, isLoading, error } = useValues(userAddress);
  const value = items.find((item) => item.id === id);
  const vote = standings.standings.find((s) => s.tripleId === value?.claimId);
  const { members, memberVoters } = standings;

  return (
    <ClaimPage
      kind="value"
      item={value}
      claims={claims}
      isLoading={isLoading}
      hasError={!!error}
      userAddress={userAddress}
      properties={
        // one member, one vote, whatever each one staked
        <ItemProperty label="Members’ vote">
          {standings.isLoading ? (
            <Skeleton className="h-4 w-28 rounded-sm" />
          ) : standings.error || !vote ? (
            "Couldn’t be read"
          ) : vote.voters === 0 ? (
            "None yet"
          ) : (
            <>
              <span title="The part of a member’s vote it got, on average">
                {pct(vote.net / memberVoters)}% of a vote
              </span>
              <span className="block text-muted">
                {sidesOf(vote.membersFor, vote.membersAgainst)}
              </span>
            </>
          )}
          {!standings.isLoading && (
            <span className="block text-muted">
              {memberVoters} of {members.length} voted on the values
            </span>
          )}
        </ItemProperty>
      }
    />
  );
}

/** "3 members FOR, 1 AGAINST", a side nobody took left out. */
const sidesOf = (pro: number, against: number) =>
  [
    { count: pro, side: "FOR" },
    { count: against, side: "AGAINST" },
  ]
    .filter(({ count }) => count > 0)
    .map(({ count, side }, i) =>
      i === 0
        ? `${count} ${count === 1 ? "member" : "members"} ${side}`
        : `${count} ${side}`,
    )
    .join(", ");
