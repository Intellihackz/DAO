import type { Address, Hex } from "viem";
import { z } from "zod";

import { historySignalFilter } from "../delegation/redeemed-votes";
import { PAGE_SIZE, readAllPages } from "../intuition/pages";
import {
  BEST_OF,
  MEMBER_ORGS,
  MEMBER_PREDICATES,
  META,
  QUEST_COLLECTION,
} from "../quests/constants";
import { MEMBERSHIP_WHERE } from "../quests/membership";
import {
  parseTimestampAtomText,
  type GraphqlRequest,
} from "../quests/schedule";
import { DAO_CLAIMS, daoClaimsWhere, type DaoClaimKind } from "./claims";

/**
 * Where the activity comes from (glossary, Activity): the claims behind
 * everything members decide, and the stakes on them. Pure data and reads, so
 * a script or a bot tells the same activity as the app.
 */

/** What a claim is about: an item of a content type, or an entry to a quest. */
export const ITEM_KINDS = [
  "quest",
  "entry",
  "value",
  "member",
  "budgetLine",
] as const;

export type ItemKind = (typeof ITEM_KINDS)[number];

/** A filter on the indexer's rows. */
type Where = Record<string, unknown>;

const isQuest = {
  predicate: { label: { _eq: BEST_OF } },
  object: { label: { _eq: QUEST_COLLECTION } },
};

/** The predicates of a quest's dates, `(quest, starts_on, <unix time>)`. */
const DATES: readonly string[] = [META.startsOn, META.endsOn];
const isDate = { predicate: { label: { _in: DATES } } };

/** The claims behind each kind of item, from anyone. */
const CLAIMS_WHERE: Record<ItemKind, Where> = {
  // the claim that proposed it, and its dates
  quest: {
    _or: [isQuest, { ...isDate, subject: { as_subject_triples: isQuest } }],
  },
  entry: {
    predicate: { label: { _eq: BEST_OF } },
    object: { as_subject_triples: isQuest },
  },
  value: daoClaimsWhere("value"),
  member: MEMBERSHIP_WHERE,
  budgetLine: daoClaimsWhere("budgetLine"),
};

/** Every claim behind these kinds of items. */
export const claimsWhere = (kinds: readonly ItemKind[]): Where => ({
  _or: kinds.map((kind) => CLAIMS_WHERE[kind]),
});

type Labeled = { label: string | null } | null;

/** The part of a claim that says what it is about. */
export interface ClaimLabels {
  predicate: Labeled;
  object: Labeled;
}

/** Whether a claim gives a quest one of its dates. */
export const isDateClaim = ({
  predicate,
}: Pick<ClaimLabels, "predicate">): boolean =>
  !!predicate?.label && DATES.includes(predicate.label);

/** When a quest runs, or as much of it as one claim says. */
export interface QuestDates {
  start?: Date;
  end?: Date;
}

/** The date a claim gives a quest, by its predicate; null when its object isn't a time. */
export function datesOf(claim: {
  predicate: Labeled;
  object: { data: string | null } | null;
}): QuestDates | null {
  const seconds = parseTimestampAtomText(claim.object?.data);
  if (seconds === null || !isDateClaim(claim)) return null;
  const at = new Date(seconds * 1000);
  return claim.predicate?.label === META.startsOn ? { start: at } : { end: at };
}

/** What a claim is about, by its labels; undefined when members decide nothing on it. */
export function itemKindOf(claim: ClaimLabels): ItemKind | undefined {
  if (isDateClaim(claim)) return "quest";
  const predicate = claim.predicate?.label;
  const object = claim.object?.label;
  if (!predicate || !object) return undefined;
  if (predicate === BEST_OF)
    return object === QUEST_COLLECTION ? "quest" : "entry";
  if (!MEMBER_ORGS.includes(object)) return undefined;
  if (MEMBER_PREDICATES.includes(predicate)) return "member";
  // the keys of a constant record are exactly its kinds
  return (Object.keys(DAO_CLAIMS) as DaoClaimKind[]).find((kind) =>
    DAO_CLAIMS[kind].predicates.some((label) => label === predicate),
  );
}

/** A claim behind an item, by its term ID. */
export interface ItemClaim {
  kind: ItemKind;
  id: string;
}

/** The same, with who made it, when, and what it is about. */
export interface KnownClaim extends ItemClaim {
  /** The term ID of its AGAINST side. */
  counterId: string;
  /** Who made it, by address: who proposed the item, or nominated the account. */
  creator: string;
  at: Date;
  /** What it is about: an entry's or a value's atom, or the account a membership names, in `data`. */
  subject: { id: string; label: string; data: string | null };
  /** What it says it of: the quest of an entry, the DAO for the others. */
  objectId: string;
}

const ITEM_CLAIMS = /* GraphQL */ `
  query ItemClaims($where: triples_bool_exp!, $limit: Int!, $offset: Int!) {
    triples(
      where: $where
      order_by: [{ term_id: asc }]
      limit: $limit
      offset: $offset
    ) {
      term_id
      counter_term_id
      created_at
      creator_id
      subject {
        term_id
        label
        data
      }
      predicate {
        label
      }
      object {
        term_id
        label
      }
    }
  }
`;

const label = z.string().nullable();
const itemClaimsData = z.object({
  triples: z.array(
    z.object({
      term_id: z.string(),
      counter_term_id: z.string(),
      created_at: z.string(),
      creator_id: z.string(),
      subject: z.object({ term_id: z.string(), label, data: label }).nullable(),
      predicate: z.object({ label }).nullable(),
      object: z.object({ term_id: z.string(), label }).nullable(),
    }),
  ),
});

/** Every claim members decide something on, from anyone. */
export async function readItemClaims(
  gql: GraphqlRequest,
): Promise<KnownClaim[]> {
  const claims = await readAllPages(
    gql,
    ITEM_CLAIMS,
    { where: claimsWhere(ITEM_KINDS) },
    {
      size: PAGE_SIZE.triples,
      parse: (data) => itemClaimsData.parse(data).triples,
      keyOf: (claim) => claim.term_id,
    },
  );
  return claims.flatMap((claim) => {
    const kind = itemKindOf(claim);
    const { subject, object } = claim;
    if (!kind || !subject || !object) return [];
    return [
      {
        kind,
        id: claim.term_id,
        counterId: claim.counter_term_id,
        creator: claim.creator_id,
        at: new Date(claim.created_at),
        subject: {
          id: subject.term_id,
          label: subject.label ?? "",
          data: subject.data,
        },
        objectId: object.term_id,
      },
    ];
  });
}

/** One read of a feed: the stakes (`signals`), and the claims made (`triples`). */
export interface ActivityRead {
  stakes: Where;
  claims: Where;
}

/** The stakes the app counts are on MultiVault's default curve; one on another shows nowhere else either. */
const counted = (curveId: string) => ({ curve_id: { _eq: curveId } });

/** One quest's entries. The whole quest adds the claim that proposed it, and the stakes on its dates. */
export function questActivity(
  questId: string,
  { curveId, isWhole }: { curveId: string; isWhole: boolean },
): ActivityRead {
  const stakesOn = (triple: Where) => ({
    ...counted(curveId),
    term: { triple },
  });
  const entries = {
    predicate: { label: { _eq: BEST_OF } },
    object_id: { _eq: questId },
  };
  if (!isWhole) return { stakes: stakesOn(entries), claims: entries };
  const ofQuest = { subject_id: { _eq: questId } };
  const claims = [entries, { ...ofQuest, ...isQuest }];
  return {
    // a date counts once an admin holds it: its stakes tell, not the claim made before them
    stakes: stakesOn({ _or: [...claims, { ...ofQuest, ...isDate }] }),
    claims: { _or: claims },
  };
}

/** One claim: a value's, a budget line's or a membership's. */
export function claimActivity(
  claimId: string,
  { curveId }: { curveId: string },
): ActivityRead {
  const claims = { term_id: { _eq: claimId } };
  return { stakes: { ...counted(curveId), term: { triple: claims } }, claims };
}

/**
 * The kinds of items one read covers. The indexer answers two short lists of
 * claims side by side in half the time of one long one.
 */
const READ_TOGETHER: ReadonlyArray<readonly ItemKind[]> = [
  ["quest", "entry"],
  ["value", "member", "budgetLine"],
];

export interface DaoActivityOptions {
  curveId: string;
  kinds: readonly ItemKind[];
  /**
   * Every claim behind these kinds, from `readItemClaims`. The stakes are
   * asked for by them: the indexer takes most of a minute to find them by the
   * claims' labels (mainnet, 2026-12-23).
   */
  claims: readonly ItemClaim[];
  /** Only what this wallet did, or what was cast for it or by it (ADRs 0020, 0023). */
  wallet: Address | null;
  /** The transactions it redeemed as a delegate. */
  redeemedTxs: readonly Hex[];
}

/** Everything members decide, or one wallet's part in it, in the reads that answer soonest. */
export const daoActivity = ({
  curveId,
  kinds,
  claims,
  wallet,
  redeemedTxs,
}: DaoActivityOptions): ActivityRead[] =>
  READ_TOGETHER.map((group) => group.filter((kind) => kinds.includes(kind)))
    .filter((group) => group.length > 0)
    .map((group) => ({
      stakes: {
        ...counted(curveId),
        term: {
          triple: {
            term_id: {
              _in: claims
                .filter((claim) => group.includes(claim.kind))
                .map((claim) => claim.id),
            },
          },
        },
        ...(wallet ? historySignalFilter(wallet, redeemedTxs) : {}),
      },
      claims: {
        ...claimsWhere(group),
        ...(wallet ? { creator_id: { _eq: wallet } } : {}),
      },
    }));
