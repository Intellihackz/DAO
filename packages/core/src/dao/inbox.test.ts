import { describe, expect, it } from "vitest";

import type { ItemKind, KnownClaim } from "./activity";
import {
  inboxOf,
  type InboxFacts,
  type InboxNews,
  type InboxQuest,
  type OthersStake,
} from "./inbox";

const ME = "0xMe";
const ZET = "0xZet";
const MAX = "0xMax";
const ADMIN = "0xAdmin";
const day = (n: number, hour = 0) => new Date(Date.UTC(2026, 11, n, hour));

/** A week, from Monday the 7th to Sunday the 13th, proposed on the 1st and scheduled on the 5th. */
const START = day(7);
const END = new Date("2026-12-13T23:59:59.999Z");
const LAST_DAY = new Date("2026-12-12T23:59:59.999Z");
const quest = (over: Partial<InboxQuest> = {}): InboxQuest => ({
  id: "q",
  title: "Write the guide",
  claimId: "q-claim",
  proposer: ZET,
  proposedAt: day(1),
  start: START,
  end: END,
  hasWindow: true,
  scheduled: { admin: ADMIN, at: day(5) },
  ...over,
});
const PROPOSAL = quest({ start: undefined, end: undefined, scheduled: null });

const claim = (
  kind: ItemKind,
  id: string,
  over: Partial<KnownClaim> = {},
): KnownClaim => ({
  kind,
  id: `${id}-claim`,
  counterId: `${id}-against`,
  creator: ZET,
  at: day(2),
  subject: { id, label: `The ${id}`, data: null },
  objectId: kind === "entry" ? "q" : "dao",
  ...over,
});
/** A membership of someone's, by their address. */
const membership = (who: string, over: Partial<KnownClaim> = {}) =>
  claim("member", who, { subject: { id: who, label: "", data: who }, ...over });
const MEMBER = {
  claims: [membership(ME)],
  approvals: [{ claimId: `${ME}-claim`, by: ADMIN, at: day(2, 5) }],
};
const stake = (
  on: string,
  by: string,
  at: Date,
  over: Partial<OthersStake> = {},
): OthersStake => ({
  claimId: `${on}-claim`,
  by,
  at,
  side: "for",
  isWithdrawal: false,
  ...over,
});

const inbox = (now: Date, facts: Partial<InboxFacts>, me = ME) =>
  inboxOf({
    me,
    now,
    isAdmin: (address) => address === ADMIN,
    quests: [],
    claims: [],
    approvals: [],
    held: [],
    stakes: [],
    casts: [],
    voices: [],
    ...facts,
  });
/** What the line of an item says; undefined without one. */
const newsOf = (id: string, now: Date, facts: Partial<InboxFacts>, me = ME) =>
  inbox(now, facts, me).find((line) => line.id === id)?.news;
const kindOf = (...asked: Parameters<typeof newsOf>) => newsOf(...asked)?.kind;

describe("a quest, for a member", () => {
  const facts = { ...MEMBER, quests: [quest()], held: [] };
  const entry = claim("entry", "e");
  const voted = {
    ...MEMBER,
    quests: [quest()],
    claims: [...MEMBER.claims, entry],
    held: [{ claimId: "e-claim", side: "against" as const, since: day(8) }],
  };

  it("says that it opened, that its last day began without their vote, then that it ended", () => {
    expect(newsOf("quest:q", day(6), facts)).toBeUndefined();
    expect(newsOf("quest:q", day(9), facts)).toEqual({
      kind: "opened",
      end: END,
      isMember: true,
      hasVoted: false,
    });
    expect(newsOf("quest:q", day(13), facts)).toEqual({
      kind: "last-day",
      end: END,
    });
    expect(newsOf("quest:q", day(14), facts)).toEqual({
      kind: "ended",
      end: END,
      entries: [],
    });
  });

  it("leaves them alone on the last day once they have voted, FOR or AGAINST", () => {
    expect(newsOf("quest:q", day(13), voted)).toEqual({
      kind: "opened",
      end: END,
      isMember: true,
      hasVoted: true,
    });
  });

  it("dates each of them by when it happened", () => {
    const at = (now: Date) =>
      inbox(now, facts).find((line) => line.id === "quest:q")?.at;
    expect(at(day(9))).toEqual(START);
    expect(at(day(13))).toEqual(LAST_DAY);
    expect(at(day(14))).toEqual(END);
  });

  it("is not theirs when they became a member after it ended", () => {
    const late = {
      ...facts,
      approvals: [{ claimId: `${ME}-claim`, by: ADMIN, at: day(15) }],
    };
    expect(kindOf("quest:q", day(16), late)).toBeUndefined();
  });
});

describe("a quest, for anyone else", () => {
  const entries = [
    claim("entry", "e"),
    claim("entry", "mine", { creator: ME }),
  ];

  it("says nothing to someone who has no part in it", () => {
    expect(inbox(day(9), { quests: [quest()], claims: [entries[0]] })).toEqual(
      [],
    );
  });

  it("tells whoever voted on it, or submitted an entry, that it opened and ended", () => {
    const voter = {
      quests: [quest()],
      claims: [entries[0]],
      held: [{ claimId: "e-claim", side: "for" as const, since: day(8) }],
    };
    expect(kindOf("quest:q", day(9), voter)).toBe("opened");
    // it is not up to them: only members' votes pick the winners
    expect(kindOf("quest:q", day(13), voter)).toBe("opened");
    expect(kindOf("quest:q", day(14), voter)).toBe("ended");
    expect(
      newsOf("quest:q", day(14), { quests: [quest()], claims: entries }),
    ).toEqual({ kind: "ended", end: END, entries: ["mine-claim"] });
  });

  it("isn't about someone who staked once it was over", () => {
    const late = { claimId: "e-claim", side: "for" as const, since: day(15) };
    const backed = { ...late, claimId: "q-claim" };
    expect(
      inbox(day(16), {
        quests: [quest()],
        claims: [entries[0]],
        held: [late, backed],
      }),
    ).toEqual([]);
  });

  it("tells who proposed it, and who backed it before, that it is scheduled", () => {
    const mine = { quests: [quest({ proposer: ME })] };
    expect(newsOf("quest:q", day(6), mine)).toEqual({
      kind: "scheduled",
      start: START,
      end: END,
      isProposer: true,
    });
    const backed = (side: "for" | "against", since: Date) => ({
      quests: [quest()],
      held: [{ claimId: "q-claim", side, since }],
    });
    expect(newsOf("quest:q", day(6), backed("for", day(3)))).toMatchObject({
      kind: "scheduled",
      isProposer: false,
    });
    expect(inbox(day(6), backed("against", day(3)))).toEqual([]);
    expect(inbox(day(6, 9), backed("for", day(6)))).toEqual([]);
  });

  it("doesn't tell an admin what they did themselves", () => {
    const own = quest({ proposer: ME, scheduled: { admin: ME, at: day(5) } });
    expect(inbox(day(6), { quests: [own] })).toEqual([]);
  });
});

describe("a quest and delegates", () => {
  const voice = {
    owner: ZET,
    from: ZET,
    questId: null,
    cap: 5n,
    at: day(1),
  };

  it("tells a delegate when they can vote, with how many voices, and until when", () => {
    const facts = {
      quests: [quest()],
      voices: [voice, { ...voice, owner: MAX, questId: "q" }],
    };
    expect(kindOf("quest:q", day(9), facts)).toBeUndefined();
    expect(newsOf("quest:q", day(10), facts)).toEqual({
      kind: "delegates-vote",
      until: LAST_DAY,
      voices: 2,
    });
    // from the last day on, they can't any more
    expect(kindOf("quest:q", day(13), facts)).toBeUndefined();
  });

  it("counts no voice for another quest, and opens no window on dates that aren't timestamps", () => {
    const other = { ...voice, questId: "another" };
    expect(
      kindOf("quest:q", day(10), { quests: [quest()], voices: [other] }),
    ).toBeUndefined();
    const pinned = quest({ hasWindow: false });
    expect(
      kindOf("quest:q", day(10), { quests: [pinned], voices: [voice] }),
    ).toBeUndefined();
  });

  it("names who voted for the visitor, and says when they alone can change it", () => {
    const facts = {
      quests: [quest()],
      casts: [
        { questId: "q", delegate: MAX, at: day(11) },
        { questId: "q", delegate: ZET, at: day(10, 4) },
        { questId: "q", delegate: MAX, at: day(10, 2) },
        { questId: "another", delegate: ADMIN, at: day(12) },
      ],
    };
    expect(newsOf("quest:q", day(12), facts)).toEqual({
      kind: "voted-for-you",
      delegates: [MAX, ZET],
      end: END,
      isLastDay: false,
    });
    expect(newsOf("quest:q", day(13), facts)).toMatchObject({
      kind: "voted-for-you",
      isLastDay: true,
    });
    expect(kindOf("quest:q", day(14), facts)).toBe("ended");
  });
});

describe("what someone proposed", () => {
  const value = claim("value", "v", { creator: ME });

  it("tells who staked on it, the last one first, with the side they all took", () => {
    const stakes = [
      stake("v", MAX, day(9)),
      stake("v", ZET, day(8)),
      stake("v", MAX, day(7)),
    ];
    const facts = { claims: [value], stakes };
    expect(inbox(day(10), facts)).toEqual([
      {
        id: "value:v",
        item: { kind: "value", id: "v", title: "The v" },
        news: { kind: "staked", people: [MAX, ZET], side: "for" },
        at: day(9),
      },
    ]);
    const split = [stake("v", MAX, day(9), { side: "against" }), stakes[1]];
    expect(
      newsOf("value:v", day(10), { claims: [value], stakes: split }),
    ).toEqual({ kind: "staked", people: [MAX, ZET], side: null });
  });

  it("says nothing of a stake taken back, nor of a stake on someone else's", () => {
    const back = stake("v", MAX, day(9), { isWithdrawal: true });
    expect(inbox(day(10), { claims: [value], stakes: [back] })).toEqual([]);
    expect(
      inbox(day(10), {
        claims: [claim("value", "v")],
        stakes: [stake("v", MAX, day(9))],
      }),
    ).toEqual([]);
  });

  it("counts the stakes on a proposal until it starts, and on an entry until its quest ends", () => {
    const mine = { quests: [quest({ proposer: ME, scheduled: null })] };
    const early = [stake("q", MAX, day(6))];
    expect(kindOf("quest:q", day(6, 5), { ...mine, stakes: early })).toBe(
      "staked",
    );
    const late = [stake("q", MAX, day(9))];
    expect(kindOf("quest:q", day(10), { ...mine, stakes: late })).toBe(
      "opened",
    );

    const entry = claim("entry", "e", { creator: ME });
    const votes = [stake("e", ZET, day(15)), stake("e", MAX, day(9))];
    const facts = { quests: [quest()], claims: [entry], stakes: votes };
    const line = inbox(day(16), facts).find((l) => l.id === "entry:e");
    expect(line).toMatchObject({
      item: { kind: "entry", title: "The e", questId: "q" },
      news: { people: [MAX] },
      at: day(9),
    });
  });
});

describe("a membership", () => {
  const line = `member:${ME}`;

  it("tells someone they were nominated, who staked on it, then that they are a member", () => {
    const claims = [membership(ME)];
    expect(newsOf(line, day(3), { claims })).toEqual({
      kind: "nominated",
      by: ZET,
    });
    const stakes = [stake(ME, MAX, day(4))];
    expect(kindOf(line, day(5), { claims, stakes })).toBe("staked");
    const approvals = [{ claimId: `${ME}-claim`, by: ADMIN, at: day(6) }];
    const later = [stake(ME, MAX, day(8)), stake(ME, ADMIN, day(6)), ...stakes];
    expect(newsOf(line, day(9), { claims, approvals, stakes: later })).toEqual({
      kind: "approved",
      by: ADMIN,
    });
  });

  it("says once that they are a member, when an admin nominated and approved them together", () => {
    const at = day(2);
    expect(
      newsOf(line, day(3), {
        claims: [membership(ME, { creator: ADMIN, at })],
        approvals: [{ claimId: `${ME}-claim`, by: ADMIN, at }],
        stakes: [stake(ME, ADMIN, at)],
      }),
    ).toEqual({ kind: "approved", by: ADMIN });
  });

  it("says nothing to someone who nominated themselves, until something happens", () => {
    const claims = [membership(ME, { creator: ME })];
    expect(inbox(day(3), { claims })).toEqual([]);
    const approvals = [{ claimId: `${ME}-claim`, by: ADMIN, at: day(6) }];
    expect(kindOf(line, day(7), { claims, approvals })).toBe("approved");
  });

  it("tells them when an admin takes it back, whole, and not when anyone else leaves", () => {
    const claims = [membership(ME)];
    const back = (by: string) => [
      stake(ME, by, day(9), { isWithdrawal: true }),
    ];
    expect(kindOf(line, day(10), { claims, stakes: back(ADMIN) })).toBe(
      "removed",
    );
    expect(kindOf(line, day(10), { claims, stakes: back(MAX) })).toBe(
      "nominated",
    );
    // the admin still holds a part of it
    expect(kindOf(line, day(10), { ...MEMBER, stakes: back(ADMIN) })).toBe(
      "approved",
    );
  });

  it("tells whoever nominated someone that they are a member, and nobody else", () => {
    const claims = [membership(MAX, { creator: ME })];
    const approvals = [{ claimId: `${MAX}-claim`, by: ADMIN, at: day(6) }];
    expect(newsOf(`member:${MAX}`, day(7), { claims, approvals })).toEqual({
      kind: "approved",
      by: ADMIN,
    });
    expect(inbox(day(7), { claims, approvals }, ZET)).toEqual([]);
    // an admin who nominates and approves someone knows it
    const own = [membership(MAX, { creator: ADMIN })];
    expect(inbox(day(7), { claims: own, approvals }, ADMIN)).toEqual([]);
  });
});

describe("what waits for an admin", () => {
  it("is a nomination and a quest proposal nobody has decided yet", () => {
    const facts = { quests: [PROPOSAL], claims: [membership(MAX)] };
    const waiting: InboxNews = { kind: "waiting", by: ZET };
    const lines = inbox(day(3), facts, ADMIN);
    expect(lines.map(({ id, news }) => [id, news])).toEqual([
      [`member:${MAX}`, waiting],
      ["quest:q", waiting],
    ]);
    expect(inbox(day(3), facts)).toEqual([]);
  });

  it("is neither what they proposed themselves nor what is decided", () => {
    const approvals = [{ claimId: `${MAX}-claim`, by: ADMIN, at: day(3) }];
    expect(
      inbox(
        day(4),
        {
          quests: [quest(), { ...PROPOSAL, id: "own", proposer: ADMIN }],
          claims: [membership(MAX)],
          approvals,
        },
        ADMIN,
      ),
    ).toEqual([]);
  });
});

describe("a voice", () => {
  const given = { owner: ZET, from: ZET, questId: null, cap: 5n, at: day(3) };

  it("tells who gave it, or who passed it on, once for each owner", () => {
    const passed = { ...given, from: MAX, questId: "q", cap: 2n, at: day(4) };
    expect(inbox(day(5), { voices: [given, passed] })).toEqual([
      {
        id: `voice:${ZET}`,
        item: { kind: "voice", id: ZET, title: "" },
        news: { kind: "given", from: MAX, questId: "q", cap: 2n },
        at: day(4),
      },
    ]);
  });

  it("is never the visitor's own", () => {
    const own = { ...given, owner: ME.toUpperCase().replace("0X", "0x") };
    expect(inbox(day(5), { voices: [own] })).toEqual([]);
  });
});

describe("the inbox", () => {
  it("has one line for an item, the newest first, for a month", () => {
    const value = claim("value", "v", { creator: ME });
    const facts = {
      ...MEMBER,
      quests: [quest()],
      claims: [...MEMBER.claims, value],
      stakes: [stake("v", MAX, day(20))],
    };
    const idsAt = (now: Date) => inbox(now, facts).map((line) => line.id);
    expect(idsAt(day(21))).toEqual(["value:v", "quest:q", `member:${ME}`]);
    expect(idsAt(day(2 + 32))).toEqual(["value:v", "quest:q"]);
    expect(idsAt(day(20 + 31))).toEqual([]);
  });

  it("tells nothing that is still to come", () => {
    expect(inbox(day(4), { quests: [quest({ proposer: ME })] })).toEqual([]);
  });

  it("knows an address in any case", () => {
    const claims = [membership(ME.toLowerCase())];
    expect(inbox(day(3), { claims }, ME)).toHaveLength(1);
  });
});
