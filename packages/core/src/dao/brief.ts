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

/** What the brief is told from. Null is what couldn't be read, and it is never guessed at. */
export interface BriefFacts {
  quests: readonly BriefQuest[];
  isMember: boolean | null;
  /** How many entries the live quest has. */
  entries: number | null;
  /** Whether the visitor staked on an entry of the live quest. */
  hasVoted: boolean | null;
  members: number;
  /** Members who voted on the live quest. */
  voted: number | null;
}

export type Brief =
  /** The visitor is a member and hasn't voted. `voted` others have. */
  | {
      kind: "vote";
      quest: BriefQuest & { end: Date };
      voted: number | null;
      members: number;
    }
  /** They voted: who else has. */
  | {
      kind: "voted";
      quest: BriefQuest & { end: Date };
      voted: number | null;
      members: number;
    }
  /** It runs, and nobody can tell whether they have a vote, or whether they cast it. */
  | { kind: "open"; quest: BriefQuest & { end: Date } }
  /** They aren't a member, or nobody has entered yet: they can. */
  | { kind: "enter"; quest: BriefQuest & { end: Date }; isFirst: boolean }
  | { kind: "next"; quest: BriefQuest & { start: Date } }
  /** Nothing runs and nothing is planned. */
  | { kind: "quiet"; proposals: number };

/** The quest under way: the one that ends first, if two ever run. */
export const liveQuest = <Quest extends BriefQuest>(
  quests: readonly Quest[],
): (Quest & { end: Date }) | undefined =>
  quests
    .filter((quest) => quest.stage === "live")
    .flatMap((quest) => (quest.end ? [{ ...quest, end: quest.end }] : []))
    .sort((a, b) => a.end.getTime() - b.end.getTime())[0];

export function briefOf(facts: BriefFacts): Brief {
  const { quests, isMember, entries, hasVoted, members, voted } = facts;
  const live = liveQuest(quests);
  if (live) {
    if (isMember === false || entries === 0)
      return { kind: "enter", quest: live, isFirst: entries === 0 };
    // asking someone who voted to vote is worse than not asking
    if (isMember === null || hasVoted === null)
      return { kind: "open", quest: live };
    return {
      kind: hasVoted ? "voted" : "vote",
      quest: live,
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
