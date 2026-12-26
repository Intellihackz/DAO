import {
  sharesOf,
  type GetTriplesWithPositionsData,
} from "@intuition-box/core/intuition/queries";

import type { ClaimStandings } from "@/quests/standings";

import { PerspectiveSelect } from "./perspective";
import { globalRanking, membersRanking, MINE } from "./ranking";
import { StakeDistribution } from "./stake-distribution";
import type { ClaimHint } from "./types";
import { usePerspective } from "./use-perspective";

export interface StakeFromPerspectiveProps {
  claims: GetTriplesWithPositionsData;
  /** The members' vote on the same claims. */
  standings: ClaimStandings;
  claimHint: ClaimHint;
  userAddress?: string;
}

/**
 * Claims to stake on together, laid out as a quest's vote. The perspective
 * picked, everyone's stakes, the members' vote or one's own, orders them and
 * fills the sliders one starts from.
 */
export function StakeFromPerspective({
  claims,
  standings,
  claimHint,
  userAddress,
}: StakeFromPerspectiveProps) {
  const { noun } = claimHint;
  const hasVoted = claims.triples.some(
    (t) => sharesOf(t.positions) > 0n || sharesOf(t.counter_positions) > 0n,
  );
  const { perspective, perspectives, setPerspective } = usePerspective({
    hasVoted,
  });

  const ranking =
    perspective === "members"
      ? membersRanking(standings)
      : perspective === "mine"
        ? MINE
        : globalRanking(claims.triples);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex w-full flex-col gap-2 @xl:flex-row @xl:items-center @xl:justify-between">
        <p className="max-w-prose text-sm text-muted">
          {perspective === "mine"
            ? "Your current vote. Adjust the sliders and update it."
            : perspective === "global"
              ? `Everyone’s stakes. Each ${noun} shows its part of all the stake on this list. Adjust the sliders to make them yours, then vote.`
              : standings.isLoading
                ? "Loading the members’ vote…"
                : `${standings.memberVoters} of ${standings.members.length} members voted, one vote each. Each ${noun} shows the part of a vote it got, on average.`}
        </p>
        <PerspectiveSelect
          perspective={perspective}
          perspectives={perspectives}
          onChange={setPerspective}
        />
      </div>
      <StakeDistribution
        triplesData={claims}
        userAddress={userAddress}
        ranking={ranking}
        claimHint={claimHint}
      />
    </div>
  );
}
