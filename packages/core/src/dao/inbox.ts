import {
  DELEGATE_CLOSES,
  DELEGATE_OPENS,
} from "../delegation/quest-vote-enforcer";
import type { ItemKind, KnownClaim } from "./activity";

/**
 * What the inbox tells (glossary, Inbox; ADR 0179): what happened to the items
 * that are someone's, each on one line. Pure rules over what was read
 * (`inbox-reads.ts`), so a script or a bot tells the same news as the app.
 */

export type Side = "for" | "against";

/** A quest as the inbox needs it, a proposal included. */
export interface InboxQuest {
  id: string;
  title: string;
  /** The claim that proposed it, one stakes on. */
  claimId: string;
  /** Who proposed it, by address, and when. */
  proposer: string;
  proposedAt: Date;
  /** Its days, none for a proposal. */
  start?: Date;
  end?: Date;
  /** Whether delegates vote on it: only dates held as timestamps open a window (ADR 0002). */
  hasWindow: boolean;
  /** The admin who gave it its dates. */
  scheduled: { admin: string; at: Date } | null;
}

/** A stake the visitor holds. */
export interface Holding {
  claimId: string;
  side: Side;
  since: Date;
}

/** A stake someone else placed, or took back, on a claim of the visitor's. */
export interface OthersStake {
  claimId: string;
  side: Side;
  by: string;
  at: Date;
  isWithdrawal: boolean;
}

/** An admin's stake FOR a membership, which makes a member (glossary, Member). */
export interface Approval {
  claimId: string;
  by: string;
  at: Date;
}

/** What a delegate cast for the visitor on a quest, in one transaction. */
export interface CastVote {
  questId: string;
  /** Null when nobody could tell whose key it was. */
  delegate: string | null;
  at: Date;
}

/** A voice the visitor was given, or that someone passed on to them. */
export interface GivenVoice {
  owner: string;
  /** Who handed it over: its owner, or whoever carried it before. */
  from: string;
  /** The one quest it is for; null for every quest. */
  questId: string | null;
  cap: bigint;
  at: Date;
}

export interface InboxFacts {
  /** The visitor, by address. */
  me: string;
  now: Date;
  isAdmin: (address: string) => boolean;
  quests: readonly InboxQuest[];
  /** Every claim members decide something on. */
  claims: readonly KnownClaim[];
  approvals: readonly Approval[];
  held: readonly Holding[];
  /** The newest first, as `casts`. */
  stakes: readonly OthersStake[];
  casts: readonly CastVote[];
  voices: readonly GivenVoice[];
}

/** What happened. */
export type InboxNews =
  /** An admin gave a quest its days, one the visitor proposed or backed. */
  | { kind: "scheduled"; start: Date; end: Date; isProposer: boolean }
  /** A quest opened. */
  | { kind: "opened"; end: Date; isMember: boolean; hasVoted: boolean }
  /** Delegates may vote on it, with the voices the visitor carries. */
  | { kind: "delegates-vote"; until: Date; voices: number }
  /** A delegate voted for the visitor, who has the last word until the end. */
  | {
      kind: "voted-for-you";
      delegates: ReadonlyArray<string | null>;
      end: Date;
      /** Delegates are done: only the visitor can change it. */
      isLastDay: boolean;
    }
  /** Its last day began, and the visitor, a member, hasn't voted. */
  | { kind: "last-day"; end: Date }
  /** It ended. `entries` are the claims of the visitor's own. */
  | { kind: "ended"; end: Date; entries: readonly string[] }
  /** Others staked on it, the last one first. No side when they took both. */
  | { kind: "staked"; people: readonly string[]; side: Side | null }
  | { kind: "nominated"; by: string }
  | { kind: "approved"; by: string }
  /** An admin took back what made the visitor a member. */
  | { kind: "removed" }
  | { kind: "given"; from: string; questId: string | null; cap: bigint }
  /** It waits for the visitor, an admin. */
  | { kind: "waiting"; by: string };

/** What a line is about. */
export interface InboxItem {
  kind: ItemKind | "voice";
  /** Its atom's term ID; an account's address for a membership and a voice. */
  id: string;
  /** Its name on the graph; empty for an account. */
  title: string;
  /** The quest an entry is for. */
  questId?: string;
}

/** An item, and the last thing that happened to it. */
export interface InboxLine {
  /** What tells it from the other lines, and what was read of it. */
  id: string;
  item: InboxItem;
  news: InboxNews;
  at: Date;
}

const DAY = 86_400_000;
/** How long a line stays. The activity and the History keep everything. */
export const INBOX_DAYS = 30;

const msOf = (seconds: bigint) => Number(seconds) * 1000;
const after = (date: Date, ms: number) => new Date(date.getTime() + ms);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const once = <T>(list: readonly T[]) => [...new Set(list)];

/** Something that happened, and when. */
interface Dated {
  news: InboxNews;
  at: Date;
}

/** What others staked on a claim, until it didn't matter any more. */
function stakesOn(
  { id }: Pick<KnownClaim, "id">,
  { stakes }: InboxFacts,
  until?: Date,
): Dated[] {
  const placed = stakes.filter(
    (s) => s.claimId === id && !s.isWithdrawal && (!until || s.at < until),
  );
  if (placed.length === 0) return [];
  const [{ at, side }] = placed;
  return [
    {
      at,
      news: {
        kind: "staked",
        people: once(placed.map((s) => s.by)),
        side: placed.every((s) => s.side === side) ? side : null,
      },
    },
  ];
}

/** The claim that the visitor is a member, and what made them one. */
function membershipOf({ me, claims, approvals }: InboxFacts) {
  const claim = claims.find(
    ({ kind, subject }) =>
      kind === "member" && !!subject.data && same(subject.data, me),
  );
  return {
    claim,
    approval: approvals.find(({ claimId }) => claimId === claim?.id),
  };
}

/** What happened to a quest, in the order of its week. */
function questNews(quest: InboxQuest, facts: InboxFacts): Dated[] {
  const { me, now, isAdmin, claims, held, casts, voices } = facts;
  const { id, claimId, start, end, scheduled } = quest;
  const isProposer = same(quest.proposer, me);
  const news = isProposer ? stakesOn({ id: claimId }, facts, start) : [];
  if (!start || !end) {
    if (isAdmin(me) && !isProposer)
      news.push({
        at: quest.proposedAt,
        news: { kind: "waiting", by: quest.proposer },
      });
    return news;
  }

  const backing = held.find((h) => h.claimId === claimId && h.side === "for");
  if (
    scheduled &&
    !same(scheduled.admin, me) &&
    (isProposer || (backing && backing.since < scheduled.at))
  )
    news.push({
      at: scheduled.at,
      news: { kind: "scheduled", start, end, isProposer },
    });

  const entries = claims.filter(
    ({ kind, objectId }) => kind === "entry" && objectId === id,
  );
  const own = entries.filter(({ creator }) => same(creator, me));
  const hasVoted = held.some(
    ({ claimId: on, since }) =>
      since <= end && entries.some((entry) => entry.id === on),
  );
  const cast = casts.filter(({ questId }) => questId === id);
  const { approval } = membershipOf(facts);
  const isMember = !!approval && approval.at <= end;
  if (
    isMember ||
    isProposer ||
    hasVoted ||
    own.length > 0 ||
    cast.length > 0 ||
    (backing && backing.since <= end)
  )
    news.push(
      { at: start, news: { kind: "opened", end, isMember, hasVoted } },
      {
        at: end,
        news: { kind: "ended", end, entries: own.map((entry) => entry.id) },
      },
    );

  const lastDay = after(end, -msOf(DELEGATE_CLOSES));
  const carried = voices.filter((v) => !v.questId || v.questId === id);
  // once they are done, there is nothing left to cast
  if (quest.hasWindow && carried.length > 0 && now <= lastDay)
    news.push({
      at: after(start, msOf(DELEGATE_OPENS)),
      news: {
        kind: "delegates-vote",
        until: lastDay,
        voices: carried.length,
      },
    });
  if (cast.length > 0) {
    const vote = {
      kind: "voted-for-you",
      delegates: once(cast.map(({ delegate }) => delegate)),
      end,
    } as const;
    news.push(
      { at: cast[0].at, news: { ...vote, isLastDay: false } },
      { at: lastDay, news: { ...vote, isLastDay: true } },
    );
  } else if (isMember && !hasVoted)
    news.push({ at: lastDay, news: { kind: "last-day", end } });
  return news;
}

/** What happened to a membership: the visitor's, one they proposed, or one that waits for an admin. */
function memberNews(claim: KnownClaim, facts: InboxFacts): Dated[] {
  const { me, isAdmin, approvals, stakes } = facts;
  const isOwn = !!claim.subject.data && same(claim.subject.data, me);
  const isNominator = same(claim.creator, me);
  const approval = approvals.find(({ claimId }) => claimId === claim.id);
  if (!isOwn && !isNominator)
    return isAdmin(me) && !approval
      ? [{ at: claim.at, news: { kind: "waiting", by: claim.creator } }]
      : [];

  const news: Dated[] = isNominator
    ? []
    : [{ at: claim.at, news: { kind: "nominated", by: claim.creator } }];
  // once they are a member, a stake changes nothing
  news.push(...stakesOn(claim, facts, approval?.at));
  if (approval && !same(approval.by, me))
    news.push({ at: approval.at, news: { kind: "approved", by: approval.by } });
  const removal = stakes.find(
    ({ claimId, side, by, isWithdrawal }) =>
      claimId === claim.id && side === "for" && isWithdrawal && isAdmin(by),
  );
  if (isOwn && !approval && removal)
    news.push({ at: removal.at, news: { kind: "removed" } });
  return news;
}

/** What happened to anything else someone proposed: an entry, a value or a budget line. */
function claimNews(claim: KnownClaim, facts: InboxFacts): Dated[] {
  if (!same(claim.creator, facts.me)) return [];
  // a vote cast after the end doesn't count
  const quest = facts.quests.find(({ id }) => id === claim.objectId);
  return stakesOn(claim, facts, quest?.end);
}

const itemOf = ({ kind, subject, objectId }: KnownClaim): InboxItem =>
  kind === "member"
    ? { kind, id: subject.data ?? subject.id, title: "" }
    : {
        kind,
        id: subject.id,
        title: subject.label,
        ...(kind === "entry" && { questId: objectId }),
      };

/**
 * The inbox of someone, the newest line first. An item has one line, with the
 * last thing that happened to it: what came before is on its page, in its
 * activity.
 */
export function inboxOf(facts: InboxFacts): InboxLine[] {
  const { me, now, quests, claims, voices } = facts;
  const told: Array<{ item: InboxItem; news: Dated[] }> = [
    ...quests.map((quest) => ({
      item: { kind: "quest" as const, id: quest.id, title: quest.title },
      news: questNews(quest, facts),
    })),
    // a quest's claims are its proposal's and its dates', told above
    ...claims
      .filter(({ kind }) => kind !== "quest")
      .map((claim) => ({
        item: itemOf(claim),
        news:
          claim.kind === "member"
            ? memberNews(claim, facts)
            : claimNews(claim, facts),
      })),
    ...voices
      .filter(({ owner }) => !same(owner, me))
      .map(({ owner, at, from, questId, cap }) => ({
        item: { kind: "voice" as const, id: owner, title: "" },
        news: [{ at, news: { kind: "given" as const, from, questId, cap } }],
      })),
  ];

  const oldest = after(now, -INBOX_DAYS * DAY);
  const lines = new Map<string, InboxLine>();
  for (const { item, news } of told) {
    const id = `${item.kind}:${item.id}`;
    for (const { at, news: latest } of news) {
      const known = lines.get(id);
      if (at > now || at < oldest || (known && known.at > at)) continue;
      lines.set(id, { id, item, news: latest, at });
    }
  }
  return [...lines.values()].sort((a, b) => b.at.getTime() - a.at.getTime());
}
