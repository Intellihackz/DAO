import type { ReactNode } from "react";

import type {
  InboxItem,
  InboxLine,
  InboxNews,
} from "@intuition-box/core/dao/inbox";
import { winnersOf } from "@intuition-box/core/quests/score-standings";

import { SideWord } from "@/activity/side-word";
import { fmtTrust } from "@/components/amount";
import { isSame } from "@/components/view-items";
import { nearDay } from "@/quests/quest-dates";
import { useQuestAtClose } from "@/quests/use-quest-outcome";

import type { InboxWords } from "./inbox-line";

/** What the visitor has a stake in, as they would call it. */
const YOURS: Record<InboxItem["kind"], string> = {
  quest: "your proposal",
  entry: "your entry",
  value: "your value",
  budgetLine: "your budget line",
  member: "your nomination",
  voice: "your voice",
};

// timestamps, read as UTC's days (ADR 0010)
const dayOf = (date: Date) => nearDay(date, { timeZone: "UTC" });

/** "zet.box", "zet.box and max.eth", "zet.box and 2 others". */
function people(
  [first, ...others]: ReadonlyArray<string | null>,
  nameOf: InboxWords["nameOf"],
): string {
  const name = first ? nameOf(first) : "A delegate";
  if (others.length === 0) return name;
  const [second] = others;
  return others.length === 1 && second
    ? `${name} and ${nameOf(second)}`
    : `${name} and ${others.length} ${others.length === 1 ? "other" : "others"}`;
}

/** What the visitor can still do: it stands out from what happened. */
function ToDo({ children }: { children: ReactNode }) {
  return <span className="text-contrast">{children}</span>;
}

export interface LineNewsProps {
  line: InboxLine;
  words: InboxWords;
}

/** What happened, then what the visitor can still do about it. */
export function LineNews({ line, words }: LineNewsProps): ReactNode {
  const { item, news } = line;
  const { me, nameOf } = words;
  const isMine = item.kind === "member" && isSame(item.id, me);
  switch (news.kind) {
    case "scheduled":
      return `${news.isProposer ? "Your proposal" : "The proposal you backed"} is scheduled, ${dayOf(news.start)} to ${dayOf(news.end)}.`;
    case "opened":
      return (
        <>
          It’s open for votes until {dayOf(news.end)}.{" "}
          {news.hasVoted
            ? "You voted."
            : news.isMember && <ToDo>You haven’t voted yet.</ToDo>}
        </>
      );
    case "last-day":
      return (
        <>
          It’s the last day. <ToDo>You haven’t voted yet.</ToDo>
        </>
      );
    case "delegates-vote":
      return (
        <>
          Delegates vote until {dayOf(news.until)}.{" "}
          <ToDo>
            You carry {news.voices} {news.voices === 1 ? "voice" : "voices"}.
          </ToDo>
        </>
      );
    case "voted-for-you":
      return (
        <>
          {people(news.delegates, nameOf)} voted for you.{" "}
          <ToDo>
            {news.isLastDay
              ? "It’s the last day, and only you can change it now."
              : `You can change it until ${dayOf(news.end)}.`}
          </ToDo>
        </>
      );
    case "ended":
      return <Ended questId={item.id} news={news} />;
    case "staked": {
      const isVote = item.kind === "entry";
      return (
        <>
          {people(news.people, nameOf)} {isVote ? "voted" : "staked"}{" "}
          {news.side ? <SideWord side={news.side} /> : "on"}{" "}
          {isMine ? "your membership" : YOURS[item.kind]}.
        </>
      );
    }
    case "nominated":
      return `${nameOf(news.by)} nominated you as a member. An approver decides.`;
    case "approved":
      return isMine
        ? `${nameOf(news.by)} made you a member. Your votes pick the quest winners.`
        : "They’re a member now. You nominated them.";
    case "removed":
      return "You’re no longer a member. Your votes don’t pick the winners any more.";
    case "given":
      return <Given owner={item.id} news={news} words={words} />;
    case "waiting":
      return item.kind === "member" ? (
        <>
          {isSame(news.by, item.id)
            ? "They nominated themselves."
            : `${nameOf(news.by)} nominated them.`}{" "}
          <ToDo>You can approve them.</ToDo>
        </>
      ) : (
        <>
          {nameOf(news.by)} proposed it. <ToDo>You can schedule it.</ToDo>
        </>
      );
  }
}

/** A voice handed over, for every quest or for one, by its owner or by whoever carried it. */
function Given({
  owner,
  news: { from, questId, cap },
  words: { nameOf, questOf },
}: {
  owner: string;
  news: Extract<InboxNews, { kind: "given" }>;
  words: InboxWords;
}) {
  const what = isSame(from, owner)
    ? "They gave you their voice"
    : `${nameOf(from)} passed their voice on to you,`;
  return questId
    ? `${what} for ${questOf(questId) ?? "one quest"}, up to ${fmtTrust(cap)}.`
    : `${what} for every quest, up to ${fmtTrust(cap)} each.`;
}

const PLACES = ["first", "second", "third"];

/** A quest that ended, by the vote at its close (ADR 0172): the visitor's place, or who won. */
function Ended({
  questId,
  news: { end, entries },
}: {
  questId: string;
  news: Extract<InboxNews, { kind: "ended" }>;
}) {
  const { closed, isLoading } = useQuestAtClose({ questId, end });
  if (isLoading) return "It ended. Reading the votes at the close…";
  if (!closed) return "It ended.";
  const winners = winnersOf(closed.standings);
  const place = winners.findIndex(({ tripleId }) => entries.includes(tripleId));
  if (place !== -1)
    return (
      <>
        It ended, and <ToDo>your entry came {PLACES[place]}</ToDo>.
      </>
    );
  const [first] = winners;
  return first
    ? `It ended, won by ${first.label}.`
    : "It ended with no winner.";
}
