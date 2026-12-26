import { createRoutesStub } from "react-router";

import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MyHome } from "./my-home";

const ME = "0x00000000000000000000000000000000000000Aa";
const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY);

const quests = vi.fn<() => object[]>();
const entries = vi.fn<() => object[]>();
const members = vi.fn<() => string[]>();
const voted = vi.fn<() => number>();
const unread = vi.fn<() => number>();
const questsError = vi.fn<() => Error | null>();
const entriesError = vi.fn<() => Error | null>();
const membersError = vi.fn<() => Error | null>();
const standingsError = vi.fn<() => Error | null>();
const isReadingVotes = vi.fn<() => boolean>();
const vouchers = vi.fn<() => object>();
const askedFor = vi.fn<(questId?: string) => void>();
vi.mock("@/quests/use-quests", () => ({
  useDatedQuests: () => ({
    quests: quests(),
    isLoading: false,
    error: questsError(),
  }),
}));
vi.mock("@/quests/use-quest-triples", () => ({
  useQuestTriples: ({ questId }: { questId?: string }) => {
    askedFor(questId);
    return entriesError()
      ? { error: entriesError() }
      : { triplesData: { triples: entries() } };
  },
}));
// none is what a failed read leaves
vi.mock("@/quests/standings", () => ({
  useQuestMembers: () => ({
    members: membersError() ? [] : members(),
    isLoading: false,
    error: membersError(),
  }),
  useQuestStandings: () => {
    // nobody's vote can be read without knowing who the members are
    const error = membersError() ?? standingsError();
    return {
      memberVoters: error || isReadingVotes() ? 0 : voted(),
      isLoading: isReadingVotes(),
      error,
    };
  },
}));
vi.mock("@/dao/dao-claims", () => ({
  useDaoClaims: () => ({ data: { triples: [{}, {}] } }),
}));
vi.mock("@/inbox/inbox-context", () => ({
  useInbox: () => ({ unread: unread() }),
}));
vi.mock("@/members/use-account-names", () => ({
  useAccountNames: () => ({ nameOf: () => "saulo.trust" }),
}));
vi.mock("@/onboarding/onboarding-banner", () => ({
  OnboardingBanner: () => null,
}));
vi.mock("./use-scenes", () => ({
  useVouchers: () => ({ people: [], isLoading: false, ...vouchers() }),
  useScenes: () => [],
}));
// each is tested where it lives
vi.mock("./sky", () => ({ Sky: () => <p>the sky</p> }));
vi.mock("./you-tiles", () => ({
  InboxTile: () => null,
  BackedTile: () => null,
  StandingTile: () => null,
  PeopleTile: () => null,
  VoiceTile: () => null,
}));
vi.mock("./network-tiles", () => ({
  StakesTile: () => null,
  PriceTile: () => null,
  TalkTile: () => null,
  AppsTile: () => null,
  EventsTile: () => null,
  ShippedTile: () => null,
}));
vi.mock("./dao-tiles", async (original) => ({
  ...(await original<object>()),
  MembersTile: () => null,
  TreasuryTile: () => null,
  ValuesTile: () => null,
  LatestTile: () => null,
}));

const Stub = createRoutesStub([
  {
    path: "/",
    Component: () => (
      <MyHome
        me={ME}
        treasury={Promise.resolve(null)}
        community={Promise.resolve({
          events: null,
          articles: null,
          shipped: null,
          crowd: null,
        })}
      />
    ),
  },
]);
const open = () => render(<Stub />);
const live = {
  id: "q1",
  title: "Give feedback",
  stage: "live",
  reward: "250 USDC",
};
const entry = (shares?: string) => ({
  positions: shares ? [{ shares }] : [],
  counter_positions: [],
});

beforeEach(() => {
  localStorage.clear();
  for (const error of [questsError, entriesError, membersError, standingsError])
    error.mockReturnValue(null);
  isReadingVotes.mockReturnValue(false);
  vouchers.mockReturnValue({ trust: 25, isWhole: true });
  askedFor.mockClear();
  quests.mockReturnValue([{ ...live, start: at(-5.2), end: at(1.2) }]);
  entries.mockReturnValue([entry(), entry(), entry()]);
  members.mockReturnValue([ME, "0x2", "0x3"]);
  voted.mockReturnValue(0);
  unread.mockReturnValue(1);
});
afterEach(() => vi.useRealTimers());

describe("The home of someone with a wallet", () => {
  // first: a page finds the visit before once
  it("says what is new since they were last here", () => {
    localStorage.setItem(
      `quest:home:testnet:${ME.toLowerCase()}`,
      JSON.stringify({
        before: null,
        now: {
          at: Date.now() - 3 * DAY,
          counts: { "entries:q1": 3, "entries:q0": 1, members: 3 },
        },
      }),
    );
    entries.mockReturnValue([...Array(5)].map(() => entry()));
    const { container } = open();
    const day = at(-3).toLocaleDateString("en-US", { weekday: "long" });
    expect(container.textContent).toContain(`Since ${day}, 2 new entries.`);
  });

  it("greets them, and asks a member to vote before all else", () => {
    const { container } = open();
    expect(
      screen.getByRole("heading", { level: 1, name: "Hello, saulo.trust" }),
    ).toBeTruthy();
    expect(container.textContent).toContain(
      "Give feedback closes in 28 hours and you haven’t voted. No member has voted yet, so yours would be the first.",
    );
    expect(
      screen.getByRole("link", { name: "Vote now" }).getAttribute("href"),
    ).toBe("/quests/q1#entries");
    expect(
      screen
        .getByRole("link", { name: "Inbox, 1 unread" })
        .getAttribute("href"),
    ).toBe("/inbox");
  });

  it("knows a stake on an entry as their vote, whichever side", () => {
    voted.mockReturnValue(2);
    entries.mockReturnValue([
      entry(),
      { positions: [], counter_positions: [{ shares: "5" }] },
    ]);
    const { container } = open();
    expect(container.textContent).toContain(
      "You voted on Give feedback, and so did 1 other member of 3.",
    );
    expect(
      screen.getByRole("link", { name: "See where it stands" }),
    ).toBeTruthy();
  });

  it("doesn’t ask for a vote when it can’t tell whether they voted", () => {
    entriesError.mockReturnValue(new Error("503"));
    const { container } = open();
    expect(container.textContent).toContain(
      "Give feedback closes in 28 hours.",
    );
    expect(container.textContent).not.toContain("you haven’t voted");
    expect(screen.getByRole("link", { name: "See the entries" })).toBeTruthy();
  });

  it("doesn’t say who voted when that couldn’t be read", () => {
    standingsError.mockReturnValue(new Error("503"));
    const { container } = open();
    expect(container.textContent).toContain(
      "Give feedback closes in 28 hours and you haven’t voted.Vote now",
    );
    expect(container.textContent).not.toContain("No member has voted");
    expect(container.textContent).not.toContain("0 of 3");
    entries.mockReturnValue([entry("5")]);
    expect(open().container.textContent).toContain(
      "You voted on Give feedback. It closes in 28 hours.",
    );
  });

  it("doesn’t take a member for someone else when the members couldn’t be read", () => {
    membersError.mockReturnValue(new Error("503"));
    const { container } = open();
    expect(screen.getByRole("link", { name: "See the entries" })).toBeTruthy();
    expect(container.textContent).not.toContain("Anyone can enter");
    expect(container.textContent).not.toContain("of 0");
  });

  it("counts one as one", () => {
    voted.mockReturnValue(1);
    expect(open().container.textContent).toContain("1 of 3 members has voted.");
    quests.mockReturnValue([{ id: "p1", title: "A", stage: "proposed" }]);
    expect(open().container.textContent).toContain(
      "1 proposal waits for your stake.",
    );
  });

  it("speaks of one quest throughout when two run, the one that ends first", () => {
    quests.mockReturnValue([
      { ...live, id: "q2", title: "Later", start: at(-1), end: at(6) },
      { ...live, start: at(-5.2), end: at(1.2) },
    ]);
    const { container } = open();
    expect(container.textContent).toContain("Give feedback closes in 28 hours");
    const week = screen.getByRole("region", { name: "This week’s quest" });
    expect(within(week).getByText("Give feedback")).toBeTruthy();
    expect(askedFor).toHaveBeenLastCalledWith("q1");
  });

  it("keeps for the next visit only what was read", () => {
    membersError.mockReturnValue(new Error("503"));
    // one of the two networks didn't answer
    vouchers.mockReturnValue({ trust: 3, isWhole: false });
    open();
    // no member, and fewer who trust them, would be news of the others next time
    expect(
      JSON.parse(
        localStorage.getItem(`quest:home:testnet:${ME.toLowerCase()}`) ?? "",
      ).now.counts,
    ).toEqual({ "entries:q1": 3, values: 2 });
  });

  it("says that the quests couldn’t be read, and not that none runs", () => {
    quests.mockReturnValue([]);
    questsError.mockReturnValue(new Error("503"));
    const { container } = open();
    expect(container.textContent).toContain(
      "The quests couldn’t be read. Refresh the page to try again.",
    );
    expect(container.textContent).not.toContain("No quest is");
  });

  it("invites someone who has no vote to enter", () => {
    members.mockReturnValue(["0x2"]);
    open();
    expect(
      screen
        .getByRole("link", { name: "Submit an entry" })
        .getAttribute("href"),
    ).toBe("/?new=entry&to=q1");
  });

  it("asks nobody to vote on a quest nobody has entered", () => {
    entries.mockReturnValue([]);
    const { container } = open();
    expect(container.textContent).toContain(
      "Give feedback closes in 28 hours. Nobody has entered yet, and the best three share the reward.",
    );
    expect(screen.getByRole("link", { name: "Submit an entry" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Vote now" })).toBeNull();
  });

  it("says where the week stands", () => {
    open();
    const week = screen.getByRole("region", { name: "This week’s quest" });
    expect(within(week).getByText("Give feedback")).toBeTruthy();
    expect(within(week).getByRole("img", { name: "Day 6 of 6" })).toBeTruthy();
    expect(within(week).getByText("0 of 3")).toBeTruthy();
    expect(within(week).getByText("250 USDC")).toBeTruthy();
  });

  it("counts no vote before the votes are in, and names no reward nobody set", () => {
    isReadingVotes.mockReturnValue(true);
    quests.mockReturnValue([
      { ...live, reward: undefined, start: at(-5.2), end: at(1.2) },
    ]);
    open();
    const week = screen.getByRole("region", { name: "This week’s quest" });
    expect(within(week).queryByText("0 of 3")).toBeNull();
    expect(within(week).getByText("None yet")).toBeTruthy();
  });

  it("has the three heights, from what is theirs to the network", () => {
    open();
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["You", "The DAO", "Intuition"]);
  });
});
