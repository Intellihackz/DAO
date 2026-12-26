/**
 * The one thing the home says first (glossary, Brief): what the DAO needs from
 * the visitor now, else what comes next. Pure rules, so a bot can say the same.
 */

/** A quest as the brief needs it. */
export interface BriefQuest {
  id: string;
  title: string;
  start?: Date;
  end?: Date;
  stage: "proposed" | "upcoming" | "live" | "ended";
}

export interface BriefFacts {
  now: Date;
  quests: readonly BriefQuest[];
  isMember: boolean;
  /** Whether the visitor staked on an entry of the live quest; null when that couldn't be read. */
  hasVoted: boolean | null;
  members: number;
  /** Members who voted on the live quest. */
  voted: number;
}

export type Brief =
  /** The visitor is a member and hasn't voted. `voted` others have. */
  | {
      kind: "vote";
      quest: BriefQuest & { end: Date };
      isLastDay: boolean;
      voted: number;
      members: number;
    }
  /** They voted: who else has. */
  | {
      kind: "voted";
      quest: BriefQuest & { end: Date };
      voted: number;
      members: number;
    }
  /** It runs, and nobody can tell whether they voted. */
  | { kind: "open"; quest: BriefQuest & { end: Date } }
  /** They aren't a member, and can enter the quest. */
  | { kind: "enter"; quest: BriefQuest & { end: Date } }
  | { kind: "next"; quest: BriefQuest & { start: Date } }
  /** Nothing runs and nothing is planned. */
  | { kind: "quiet"; proposals: number };

const DAY = 24 * 60 * 60 * 1000;

export function briefOf(facts: BriefFacts): Brief {
  const { now, quests, isMember, hasVoted, members, voted } = facts;
  const live = quests
    .filter((quest) => quest.stage === "live")
    .flatMap((quest) => (quest.end ? [{ ...quest, end: quest.end }] : []))
    // the one that ends first, if two ever run
    .sort((a, b) => a.end.getTime() - b.end.getTime())[0];
  if (live) {
    if (!isMember) return { kind: "enter", quest: live };
    // asking someone who voted to vote is worse than not asking
    if (hasVoted === null) return { kind: "open", quest: live };
    if (hasVoted) return { kind: "voted", quest: live, voted, members };
    return {
      kind: "vote",
      quest: live,
      isLastDay: live.end.getTime() - now.getTime() <= DAY,
      voted,
      members,
    };
  }
  const next = quests
    .filter((quest) => quest.stage === "upcoming")
    .flatMap((quest) => (quest.start ? [{ ...quest, start: quest.start }] : []))
    .sort((a, b) => a.start.getTime() - b.start.getTime())[0];
  if (next) return { kind: "next", quest: next };
  return {
    kind: "quiet",
    proposals: quests.filter((quest) => quest.stage === "proposed").length,
  };
}
