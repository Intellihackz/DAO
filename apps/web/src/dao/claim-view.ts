import { DAO_CLAIMS, type DaoClaimKind } from "@intuition-box/core/dao/claims";
import { STAGE_LABEL } from "@intuition-box/core/dao/stage";
import { supportOf } from "@intuition-box/core/dao/support";
import type { TripleWithPositions } from "@intuition-box/core/intuition/queries";

import {
  mostBacked,
  type ViewItem,
  type ViewType,
} from "@/components/view-items";

/** A value or a budget line in a view: what a claim on the DAO is about. */
export interface ClaimItem extends ViewItem {
  /** Its claim, (item, predicate, intuition.box), by its term ID. */
  claimId: string;
}

/** The item a claim is about, by its atom's term ID. */
export const itemOf = (claim: TripleWithPositions): string | undefined =>
  claim.subject?.term_id;

/** The items of a list of claims, each once. */
export function claimItems(claims: readonly TripleWithPositions[]) {
  const items = new Map<string, ClaimItem>();
  for (const claim of claims) {
    const id = itemOf(claim);
    // the most staked first: an item claimed twice, under both of the DAO's labels, keeps that claim
    if (!id || items.has(id)) continue;
    items.set(id, {
      id,
      claimId: claim.term_id,
      title: claim.subject?.label ?? "",
      description: claim.subject?.value?.thing?.description ?? "",
      // nothing decides on a value or a budget line yet (glossary, Stage)
      stage: "proposed",
      createdAt: claim.created_at,
      startDate: "",
      endDate: "",
      proposer: claim.creator_id,
      support: supportOf(claim),
    });
  }
  return [...items.values()];
}

const COMMON = {
  stages: { proposed: { label: STAGE_LABEL.proposed, first: mostBacked } },
  mine: { proposed: "Proposed by me", backed: "Backed by me" },
  hasDescriptions: true,
} satisfies Partial<ViewType<ViewItem>>;

/** The values and the budget lines in a view. Only the values count the members' vote for now. */
export const CLAIM_VIEW: Record<DaoClaimKind, ViewType<ViewItem>> = {
  value: {
    ...COMMON,
    noun: DAO_CLAIMS.value.plural,
    orders: {
      next: "Most support",
      members: "Members’ vote",
      newest: "Newest",
    },
  },
  budgetLine: {
    ...COMMON,
    noun: DAO_CLAIMS.budgetLine.plural,
    orders: { next: "Most support", newest: "Newest" },
  },
};
