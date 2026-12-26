import type { Support } from "@intuition-box/core/dao/support";
import { describe, expect, it } from "vitest";

import {
  findItems,
  groupByStage,
  latest,
  mostBacked,
  soonest,
  type ViewItem,
  type ViewType,
} from "./view-items";

const ME = "0x00000000000000000000000000000000000000Aa";
const support = (
  pro: bigint,
  against = 0n,
  mine: Support["mine"] = null,
): Support => ({ for: pro, against, backers: 1, mine });

const item = (id: string, change: Partial<ViewItem> = {}): ViewItem => ({
  id,
  title: id,
  description: "",
  stage: "proposed",
  createdAt: "2026-12-01T00:00:00Z",
  startDate: "",
  endDate: "",
  proposer: "0x00000000000000000000000000000000000000bB",
  support: null,
  ...change,
});

const ids = (items: ViewItem[]) => items.map((i) => i.id);
const all = { stage: null, layout: "list", order: "next" } as const;

const TYPE: ViewType<ViewItem> = {
  noun: "things",
  stages: {
    proposed: { label: "Proposed", first: mostBacked },
    upcoming: { label: "Upcoming", first: soonest("startDate") },
    live: { label: "Live", first: soonest("endDate") },
    ended: { label: "Ended", first: latest("endDate") },
  },
  mine: { proposed: "Proposed by me", backed: "Backed by me" },
  orders: {
    next: "What’s next",
    support: "Most support",
    members: "Members’ vote",
    newest: "Newest",
  },
};

describe("groupByStage", () => {
  const items = [
    item("ended", { stage: "ended" }),
    item("proposed"),
    item("live", { stage: "live" }),
  ];

  it("lists what runs now first and leaves the empty stages out", () => {
    expect(groupByStage(items, all, TYPE).map((g) => g.stage)).toEqual([
      "live",
      "proposed",
      "ended",
    ]);
  });

  it("keeps every column of a board, in the order of the stages", () => {
    const board = groupByStage(items, { ...all, layout: "board" }, TYPE);
    expect(board.map((g) => [g.stage, g.items.length])).toEqual([
      ["proposed", 1],
      ["upcoming", 0],
      ["live", 1],
      ["ended", 1],
    ]);
  });

  it("shows one stage when asked", () => {
    const groups = groupByStage(items, { ...all, stage: "live" }, TYPE);
    expect(groups.map((g) => g.stage)).toEqual(["live"]);
  });

  it("leaves out the stages a content type doesn't go through, and names the others its own way", () => {
    const people: ViewType<ViewItem> = {
      ...TYPE,
      stages: {
        proposed: { label: "Nominated", first: mostBacked },
        live: { label: "Members", first: mostBacked },
      },
    };
    const board = groupByStage(items, { ...all, layout: "board" }, people);
    expect(board.map((g) => g.label)).toEqual(["Nominated", "Members"]);
  });

  it("puts the most backed proposal first, less what is against it, then the newest", () => {
    const [group] = groupByStage(
      [
        item("contested", { support: support(10n, 9n) }),
        item("old", { support: support(5n) }),
        item("new", {
          support: support(5n),
          createdAt: "2026-12-09T00:00:00Z",
        }),
        item("unread", { support: undefined }),
      ],
      all,
      TYPE,
    );
    expect(ids(group.items)).toEqual(["new", "old", "contested", "unread"]);
  });

  it("puts the soonest to start, the soonest to end and the last ended first", () => {
    const days = ["2026-12-20T00:00:00Z", "2026-12-10T00:00:00Z"];
    const of = (stage: ViewItem["stage"], key: "startDate" | "endDate") =>
      ids(
        groupByStage(
          days.map((day) => item(day.slice(8, 10), { stage, [key]: day })),
          all,
          TYPE,
        )[0].items,
      );
    expect(of("upcoming", "startDate")).toEqual(["10", "20"]);
    expect(of("live", "endDate")).toEqual(["10", "20"]);
    expect(of("ended", "endDate")).toEqual(["20", "10"]);
  });

  it("orders every stage by support, or by date, when asked", () => {
    const pair = [
      item("backed", { stage: "ended", support: support(9n) }),
      item("recent", {
        stage: "ended",
        endDate: "2026-12-20T00:00:00Z",
        createdAt: "2026-12-15T00:00:00Z",
      }),
    ];
    const by = (order: "support" | "newest") =>
      ids(groupByStage(pair, { ...all, order }, TYPE)[0].items);
    expect(by("support")).toEqual(["backed", "recent"]);
    expect(by("newest")).toEqual(["recent", "backed"]);
  });

  it("orders by the members' vote, whatever is staked, with the ones it is against last", () => {
    const [group] = groupByStage(
      [
        item("rich", { support: support(99n), memberShare: 0.1 }),
        item("chosen", { support: support(1n), memberShare: 0.6 }),
        item("refused", { support: support(50n), memberShare: -0.3 }),
        item("unread", { support: support(5n), memberShare: undefined }),
      ],
      { ...all, order: "members" },
      TYPE,
    );
    expect(ids(group.items)).toEqual(["chosen", "rich", "unread", "refused"]);
  });
});

describe("findItems", () => {
  const items = [
    item("a", {
      title: "Missions explainer video",
      description: "Ninety seconds",
    }),
    item("b", { title: "Builder starter kit", proposer: ME.toLowerCase() }),
    item("c", { title: "An article", support: support(1n, 0n, "against") }),
  ];
  const find = (view: Parameters<typeof findItems>[1], me?: string) =>
    ids(findItems(items, view, me));

  it("finds every word typed, in the title or the description, in any case", () => {
    expect(find({ q: "VIDEO ninety", mine: null })).toEqual(["a"]);
    expect(find({ q: "  ", mine: null })).toEqual(["a", "b", "c"]);
    expect(find({ q: "video kit", mine: null })).toEqual([]);
  });

  it("finds an item by its keywords, which it doesn't show", () => {
    const person = item("p", { title: "zet.box", keywords: "0xAb12 Solidity" });
    const find = (q: string) => findItems([person], { q, mine: null });
    expect(find("solidity")).toHaveLength(1);
    expect(find("0xab")).toHaveLength(1);
    expect(find("rust")).toHaveLength(0);
  });

  it("keeps what the visitor proposed, by address in any case", () => {
    expect(find({ q: "", mine: "proposed" }, ME)).toEqual(["b"]);
  });

  it("keeps what the visitor holds a stake on, on either side", () => {
    expect(find({ q: "", mine: "backed" }, ME)).toEqual(["c"]);
  });

  it("finds nothing of the visitor's without a wallet", () => {
    expect(find({ q: "", mine: "proposed" })).toEqual([]);
  });
});
