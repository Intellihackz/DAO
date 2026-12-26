import { STAGE_LABEL } from "@intuition-box/core/dao/stage";

import {
  latest,
  mostBacked,
  soonest,
  type ViewItem,
  type ViewType,
} from "@/components/view-items";

import type { Quest } from "./use-quests";

/** A quest in a view: the stakes on its claim are read apart from it. */
export type QuestItem = Quest & Pick<ViewItem, "support">;

/** The quests in a view. What comes first in a stage is what comes next there. */
export const QUEST_VIEW: ViewType<QuestItem> = {
  noun: "quests",
  stages: {
    proposed: { label: STAGE_LABEL.proposed, first: mostBacked },
    upcoming: { label: STAGE_LABEL.upcoming, first: soonest("startDate") },
    live: { label: STAGE_LABEL.live, first: soonest("endDate") },
    ended: { label: STAGE_LABEL.ended, first: latest("endDate") },
  },
  mine: { proposed: "Proposed by me", backed: "Backed by me" },
  orders: { next: "What’s next", support: "Most support", newest: "Newest" },
};
