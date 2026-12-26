import type { TripleWithPositions } from "@intuition-box/core/intuition/queries";
import type { Standing } from "@intuition-box/core/quests/score-standings";

const ETHER = 10n ** 18n;

export interface ClaimFixture {
  /** The item's term ID. Its claim's is the same with a "c" after it, and the AGAINST side's with "cc". */
  id: string;
  name: string;
  /** What each side holds, in TRUST. */
  for?: bigint;
  against?: bigint;
  description?: string;
  createdAt?: string;
  /** The visitor's own stake, in wei, at a share price of 1. */
  held?: { side: "for" | "against"; wei: bigint };
  /** The price of a share, in thousandths; 1 unless told otherwise. */
  price?: bigint;
}

/** A value's or a budget line's claim, as the list query returns it. */
export const daoClaim = ({
  id,
  name,
  for: pro = 0n,
  against = 0n,
  description = "",
  createdAt = "2026-12-13T00:00:00Z",
  held,
  price = 1000n,
}: ClaimFixture) => {
  const side = (trust: bigint) => ({
    vaults: [
      {
        total_assets: (trust * ETHER).toString(),
        current_share_price: ((ETHER * price) / 1000n).toString(),
        // a stake has a holder
        position_count: trust > 0n ? 1 : 0,
      },
    ],
  });
  const heldOn = (side: "for" | "against") =>
    held?.side === side ? [{ shares: held.wei.toString() }] : [];
  return {
    term_id: `${id}c`,
    counter_term_id: `${id}cc`,
    created_at: createdAt,
    creator_id: "0x00000000000000000000000000000000000000bB",
    subject: { term_id: id, label: name, value: { thing: { description } } },
    predicate: { label: "is value of" },
    object: { label: "intuition.box" },
    term: side(pro),
    counter_term: side(against),
    positions: heldOn("for"),
    counter_positions: heldOn("against"),
    // only the fields the pages read
  } as unknown as TripleWithPositions;
};

export interface VoteFixture {
  /** The item's term ID. */
  id: string;
  /** The parts of the members' votes it got, FOR less AGAINST. */
  net: number;
  membersFor?: number;
  membersAgainst?: number;
}

/** The members' vote on those claims, as `useDaoStandings` gives it. */
export const daoStandings = (
  votes: VoteFixture[],
  { members = 4, memberVoters = 2 } = {},
) => ({
  standings: votes.map(
    ({ id, net, membersFor = 1, membersAgainst = 0 }) =>
      ({
        tripleId: `${id}c`,
        net,
        membersFor,
        membersAgainst,
        voters: membersFor + membersAgainst,
      }) as Standing,
  ),
  members: Array.from({ length: members }, (_, i) => `0x${i}`),
  memberVoters,
  isLoading: false,
  error: null,
});
