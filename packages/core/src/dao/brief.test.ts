// @vitest-environment node
import { describe, expect, it } from "vitest";

import { briefOf, type BriefFacts, type BriefQuest } from "./brief";

const NOW = new Date("2026-12-26T12:00:00Z");
const at = (days: number) => new Date(NOW.getTime() + days * 86_400_000);
const quest = (id: string, over: Partial<BriefQuest> = {}): BriefQuest => ({
  id,
  title: id,
  stage: "live",
  start: at(-5),
  end: at(2),
  ...over,
});
const brief = (over: Partial<BriefFacts> = {}) =>
  briefOf({
    now: NOW,
    quests: [quest("live"), quest("old", { stage: "ended", end: at(-9) })],
    isMember: true,
    hasVoted: false,
    members: 6,
    voted: 0,
    ...over,
  });

describe("briefOf: the one thing the home says first", () => {
  it("asks a member who hasn’t voted to vote", () => {
    expect(brief()).toMatchObject({
      kind: "vote",
      quest: { id: "live" },
      isLastDay: false,
      voted: 0,
      members: 6,
    });
  });

  it("knows the last day", () => {
    const quests = [quest("live", { end: at(0.9) })];
    expect(brief({ quests })).toMatchObject({ isLastDay: true });
  });

  it("asks nothing of a member whose vote couldn’t be read", () => {
    expect(brief({ hasVoted: null })).toMatchObject({
      kind: "open",
      quest: { id: "live" },
    });
  });

  it("tells a member who voted how many have", () => {
    expect(brief({ hasVoted: true, voted: 3 })).toMatchObject({
      kind: "voted",
      voted: 3,
      members: 6,
    });
  });

  it("invites someone who has no vote to enter", () => {
    expect(brief({ isMember: false }).kind).toBe("enter");
  });

  it("takes the quest that ends first when two run", () => {
    const quests = [quest("later", { end: at(6) }), quest("sooner")];
    expect(brief({ quests })).toMatchObject({ quest: { id: "sooner" } });
  });

  it("says what comes next when nothing runs, the soonest first", () => {
    const quests = [
      quest("b", { stage: "upcoming", start: at(9) }),
      quest("a", { stage: "upcoming", start: at(2) }),
      quest("c", { stage: "proposed", start: undefined }),
    ];
    expect(brief({ quests })).toMatchObject({
      kind: "next",
      quest: { id: "a" },
    });
  });

  it("counts the proposals when nothing is planned", () => {
    const quests = [
      quest("a", { stage: "proposed" }),
      quest("b", { stage: "ended" }),
    ];
    expect(brief({ quests })).toEqual({ kind: "quiet", proposals: 1 });
    expect(brief({ quests: [] })).toEqual({ kind: "quiet", proposals: 0 });
  });
});
