import { useRef, type ReactNode } from "react";

import { briefOf } from "@intuition-box/core/dao/brief";
import { sharesOf } from "@intuition-box/core/intuition/queries";
import { Skeleton } from "@waveso/ui/skeleton";
import type { Address } from "viem";

import { ButtonLink } from "@/components/button-link";
import { WhenNear } from "@/components/when-near";
import { useDaoClaims } from "@/dao/dao-claims";
import { useInbox } from "@/inbox/inbox-context";
import { INBOX_PATH } from "@/inbox/inbox-line";
import { daysBetween } from "@/lib/relative-time";
import { useNow } from "@/lib/use-now";
import { useAccountNames } from "@/members/use-account-names";
import { OnboardingBanner } from "@/onboarding/onboarding-banner";
import { useQuestMembers, useQuestStandings } from "@/quests/standings";
import { useQuestTriples } from "@/quests/use-quest-triples";
import { useDatedQuests, useQuests } from "@/quests/use-quests";

import { BriefLine } from "./brief-line";
import {
  LatestTile,
  MembersTile,
  TreasuryTile,
  ValuesTile,
  WeekTile,
} from "./dao-tiles";
import {
  AppsTile,
  EventsTile,
  PriceTile,
  ShippedTile,
  StakesTile,
  TalkTile,
} from "./network-tiles";
import { Sky } from "./sky";
import { HEIGHT_LABEL, type Height } from "./sky-scenes";
import type { Community, HomeTreasury } from "./types";
import { heightId, useHeight } from "./use-height";
import { useLastVisit } from "./use-last-visit";
import { useScenes, useVouchers } from "./use-scenes";
import {
  BackedTile,
  InboxTile,
  PeopleTile,
  StandingTile,
  VoiceTile,
} from "./you-tiles";

export interface MyHomeProps {
  /** The visitor's wallet. */
  me: Address;
  treasury: Promise<HomeTreasury | null>;
  community: Promise<Community | null>;
}

/** What a change is called, "3 new entries". */
const CHANGES: Record<string, { one: string; many: string }> = {
  entries: { one: "new entry", many: "new entries" },
  members: { one: "new member", many: "new members" },
  values: { one: "new value", many: "new values" },
  trust: { one: "more person trusts you", many: "more people trust you" },
};

/** When someone was last here, as the start of a sentence says it, "yesterday", "Wednesday", "December 3". */
function lastHere(at: Date, now: number): string {
  const days = daysBetween(at, new Date(now));
  if (days === 0) return "earlier today";
  if (days === 1) return "yesterday";
  return at.toLocaleDateString(
    undefined,
    days < 7 ? { weekday: "long" } : { day: "numeric", month: "long" },
  );
}

/** The parts of a sentence, "a, b and c". */
const listed = (parts: readonly string[]) =>
  parts.length < 2
    ? parts.join("")
    : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

/**
 * The home of someone whose wallet is connected (glossary, Home): the one
 * thing the DAO needs from them, then everything around, from what is theirs
 * to the whole network. The sky beside it goes up as one reads down.
 */
export function MyHome({ me, treasury, community }: MyHomeProps) {
  const { quests, isLoading, error: questsError } = useDatedQuests();
  const live = quests.find(
    ({ stage, start, end }) => stage === "live" && start && end,
  );
  const { triplesData: entries, error: entriesError } = useQuestTriples({
    questId: live?.id,
    userAddress: me,
  });
  const standings = useQuestStandings(live?.id);
  const briefs = useQuests();
  const reward = briefs.quests.find(({ id }) => id === live?.id)?.reward;
  const { members, isLoading: isLoadingMembers } = useQuestMembers();
  const values = useDaoClaims("value");
  const vouchers = useVouchers(me);
  const { unread } = useInbox();
  const { nameOf } = useAccountNames([me]);
  const now = useNow(60_000);

  // a stake on either side of an entry is a vote
  const hasVoted = entries
    ? entries.triples.some(
        (entry) =>
          sharesOf(entry.positions) > 0n ||
          sharesOf(entry.counter_positions) > 0n,
      )
    : null;
  const isRead =
    !isLoading &&
    !isLoadingMembers &&
    (!live || ((!!entries || !!entriesError) && !standings.isLoading));
  const brief = questsError
    ? null
    : isRead
      ? briefOf({
          now: new Date(now),
          quests,
          isMember: members.some((member) => member === me),
          hasVoted,
          members: members.length,
          voted: standings.memberVoters,
        })
      : undefined;

  const visit = useLastVisit(me, {
    // each quest's own: last week's entries aren't this week's
    ...(live && { [`entries:${live.id}`]: entries?.triples.length }),
    members: isLoadingMembers ? undefined : members.length,
    values: values.data?.triples.length,
    trust: vouchers.isLoading ? undefined : vouchers.trust,
  });
  const changeOf = (name: string) => visit?.changeOf(name) ?? 0;
  const news = Object.entries(CHANGES).flatMap(([name, { one, many }]) => {
    const by = changeOf(name === "entries" ? `entries:${live?.id}` : name);
    return by > 0 ? [`${by} ${by === 1 ? one : many}`] : [];
  });

  const sky = useRef<HTMLDivElement>(null);
  const { height, pick } = useHeight(sky);
  const scenes = useScenes(me, height);

  return (
    <div className="w-full py-6">
      <header>
        <h1 className="text-muted">Hello, {nameOf(me)}</h1>
        <BriefLine brief={brief}>
          <ButtonLink to={INBOX_PATH} variant="outline">
            {unread > 0 ? `Inbox, ${unread} unread` : "Inbox"}
          </ButtonLink>
          {visit && news.length > 0 && (
            <p className="basis-full text-sm text-muted @2xl:ml-2 @2xl:basis-auto">
              Since {lastHere(visit.at, now)}, {listed(news)}.
            </p>
          )}
        </BriefLine>
      </header>

      <OnboardingBanner />

      <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 @4xl:grid-cols-[minmax(0,1fr)_24rem] @5xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div
          ref={sky}
          className="@4xl:sticky @4xl:top-6 @4xl:col-start-2 @4xl:row-start-1 @4xl:self-start"
        >
          <Sky scenes={scenes} height={height} onHeight={pick} />
        </div>
        <div className="@container min-w-0 space-y-12 @4xl:col-start-1 @4xl:row-start-1">
          <Part height="you">
            <InboxTile me={me} />
            <BackedTile me={me} />
            <StandingTile me={me} />
            <VoiceTile />
            <PeopleTile me={me} />
          </Part>
          <Part height="dao">
            <WeekTile
              quest={
                live?.start && live.end
                  ? {
                      id: live.id,
                      title: live.title,
                      start: live.start,
                      end: live.end,
                    }
                  : undefined
              }
              entries={entries?.triples.length}
              voted={standings.memberVoters}
              members={members.length}
              reward={reward}
              isLoading={isLoading}
              hasError={!!questsError}
            />
            <MembersTile
              me={me}
              change={changeOf("members")}
              since={visit?.at}
            />
            <TreasuryTile treasury={treasury} />
            <ValuesTile me={me} change={changeOf("values")} since={visit?.at} />
            {/* read as one comes near, so that a visit starts with what is on the screen */}
            <WhenNear fallback={<Waiting />}>
              <LatestTile />
            </WhenNear>
          </Part>
          <Part height="intuition">
            <WhenNear fallback={<Waiting />}>
              <StakesTile />
              <PriceTile />
              <TalkTile community={community} />
              <AppsTile />
              <EventsTile community={community} />
              <ShippedTile community={community} />
            </WhenNear>
          </Part>
        </div>
      </div>
    </div>
  );
}

/** The room of what is read once one comes near. */
const Waiting = () => <Skeleton className="h-96 rounded-lg" />;

/** What the page says from one height. */
function Part({ height, children }: { height: Height; children: ReactNode }) {
  const id = heightId(height);
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6">
      <h2
        id={`${id}-title`}
        className="text-xl font-semibold tracking-tight text-contrast"
      >
        {HEIGHT_LABEL[height]}
      </h2>
      <div className="mt-3 grid grid-cols-1 gap-4 @xl:grid-cols-2">
        {children}
      </div>
    </section>
  );
}
