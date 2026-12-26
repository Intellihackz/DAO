import type { ReactNode } from "react";

import type { Brief } from "@intuition-box/core/dao/brief";
import { Skeleton } from "@waveso/ui/skeleton";

import { ButtonLink } from "@/components/button-link";
import { useComposerHref } from "@/components/use-composer-href";
import { relativeTime } from "@/lib/relative-time";
import { useNow } from "@/lib/use-now";

/** What stands out in the sentence: the rest of it is quieter. */
const Em = ({ children }: { children: ReactNode }) => (
  <em className="text-contrast not-italic">{children}</em>
);

const HOUR = 60 * 60 * 1000;

/** How long is left, "in 29 hours" once it is less than two days. */
function useTimeLeft(date: Date | undefined): string {
  const now = useNow(60_000);
  if (!date) return "";
  const left = date.getTime() - now;
  if (left < HOUR) return "in less than an hour";
  if (left < 48 * HOUR) {
    const hours = Math.floor(left / HOUR);
    return `in ${hours} ${hours === 1 ? "hour" : "hours"}`;
  }
  return relativeTime(new Date(now), date);
}

/** Who has voted, for a member who may be the first. Nothing when that couldn't be read. */
const votedSoFar = (voted: number | null, members: number) =>
  voted === null
    ? ""
    : voted === 0
      ? " No member has voted yet, so yours would be the first."
      : ` ${voted} of ${members} members ${voted === 1 ? "has" : "have"} voted.`;

/** Who else has, for a member who voted, one of the `voted`. */
const othersToo = (voted: number | null, members: number) => {
  if (voted === null) return "";
  const others = voted - 1;
  return others < 1
    ? ", the first member to"
    : `, and so did ${others} other ${others === 1 ? "member" : "members"} of ${members}`;
};

export interface BriefLineProps {
  /** Undefined while the quests are read, null when they couldn't be. */
  brief?: Brief | null;
  /** What else one can do from here. */
  children?: ReactNode;
}

/** The one thing the home says first, large, with the one button that answers it. */
export function BriefLine({ brief, children }: BriefLineProps) {
  const proposeHref = useComposerHref("quest");
  const quest = brief && "quest" in brief ? brief.quest : undefined;
  const entryHref = useComposerHref("entry", quest?.id);
  const left = useTimeLeft(
    brief?.kind === "next" ? brief.quest.start : quest?.end,
  );

  const say = (): { words: ReactNode; action?: ReactNode } => {
    if (brief === null)
      return {
        words: "The quests couldn’t be read. Refresh the page to try again.",
      };
    if (!brief)
      return {
        words: (
          <>
            <Skeleton className="h-8 max-w-2xl rounded-md" />
            <Skeleton className="mt-2 h-8 max-w-lg rounded-md" />
          </>
        ),
        action: <Skeleton className="h-9 w-28 rounded-md" />,
      };
    switch (brief.kind) {
      case "vote":
        return {
          words: (
            <>
              <Em>{brief.quest.title}</Em> closes <Em>{left}</Em> and you
              haven’t voted.{votedSoFar(brief.voted, brief.members)}
            </>
          ),
          action: (
            <ButtonLink to={`/quests/${brief.quest.id}#entries`}>
              Vote now
            </ButtonLink>
          ),
        };
      case "voted":
        return {
          words: (
            <>
              You voted on <Em>{brief.quest.title}</Em>
              {othersToo(brief.voted, brief.members)}. It closes <Em>{left}</Em>
              .
            </>
          ),
          action: (
            <ButtonLink to={`/quests/${brief.quest.id}#results`}>
              See where it stands
            </ButtonLink>
          ),
        };
      case "open":
        return {
          words: (
            <>
              <Em>{brief.quest.title}</Em> closes <Em>{left}</Em>.
            </>
          ),
          action: (
            <ButtonLink to={`/quests/${brief.quest.id}#entries`}>
              See the entries
            </ButtonLink>
          ),
        };
      case "enter":
        return {
          words: (
            <>
              <Em>{brief.quest.title}</Em> closes <Em>{left}</Em>.{" "}
              {brief.isFirst ? "Nobody has entered yet" : "Anyone can enter"},
              and the best three share the reward.
            </>
          ),
          action: <ButtonLink to={entryHref}>Submit an entry</ButtonLink>,
        };
      case "next":
        return {
          words: (
            <>
              Nothing to vote on right now. <Em>{brief.quest.title}</Em> opens{" "}
              <Em>{left}</Em>.
            </>
          ),
          action: (
            <ButtonLink to={`/quests/${brief.quest.id}`}>
              Read the brief
            </ButtonLink>
          ),
        };
      case "quiet":
        return {
          words: (
            <>
              No quest is planned.{" "}
              {brief.proposals === 0 ? (
                "What should the DAO do next?"
              ) : brief.proposals === 1 ? (
                <>
                  <Em>1 proposal</Em> waits for your stake.
                </>
              ) : (
                <>
                  <Em>{brief.proposals} proposals</Em> wait for your stake.
                </>
              )}
            </>
          ),
          action:
            brief.proposals > 0 ? (
              <ButtonLink to="/quests?stage=proposed">Back one</ButtonLink>
            ) : (
              <ButtonLink to={proposeHref}>Propose a quest</ButtonLink>
            ),
        };
    }
  };
  const { words, action } = say();
  return (
    <>
      <div className="mt-2 max-w-4xl text-2xl leading-snug font-medium tracking-tight text-pretty text-muted @3xl:text-3xl @3xl:leading-snug">
        {words}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {action}
        {children}
      </div>
    </>
  );
}
