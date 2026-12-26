import { useMemo } from "react";

import { supportOf, type Support } from "@intuition-box/core/dao/support";
import { QUEST_COLLECTION } from "@intuition-box/core/quests/constants";

import { useAtomIdByLabel } from "./ontology";
import { useQuestTriples } from "./use-quest-triples";

/** What a proposal's claim says, for the list one stakes on. */
export const PROPOSAL_CLAIM = {
  noun: "quest",
  stakes:
    "Staking FOR says this should be a next quest, AGAINST says it shouldn’t.",
};

/**
 * The stakes on the quests' own claims, (quest, best of, Intuition.box
 * Quest): what puts one proposal before another. `claims` are the claims
 * themselves, to stake on; `supportOf` is one quest's, by its term ID,
 * undefined while it is read and null when it can't be found.
 */
export function useQuestSupport(userAddress?: string) {
  const collection = useAtomIdByLabel(QUEST_COLLECTION);
  const { triplesData, loading, error } = useQuestTriples({
    questId: collection.data ?? undefined,
    userAddress,
  });
  const byQuest = useMemo(() => {
    const map = new Map<string, Support>();
    // the most staked first: a quest claimed twice keeps that one
    for (const claim of triplesData?.triples ?? []) {
      const quest = claim.subject?.term_id;
      if (quest && !map.has(quest)) map.set(quest, supportOf(claim));
    }
    return map;
  }, [triplesData]);
  const isLoading = collection.isLoading || (!!collection.data && loading);
  return {
    claims: triplesData,
    supportOf: (questId: string) =>
      byQuest.get(questId) ?? (isLoading ? undefined : null),
    isLoading,
    error: collection.error ?? error,
  };
}
