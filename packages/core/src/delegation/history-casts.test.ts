import { describe, expect, it } from "vitest";

import {
  filterHistory,
  groupHistory,
  type HistoryEvent,
  type HistoryItem,
} from "./history-casts";

/**
 * The History's blocks and chips (ADR 0024), on events shaped like tx
 * 0x0bc4…5189 on 13579: delegate 0xE596…1AA1 cast for two owners on one
 * quest, five votes each, interleaved as the indexer returns them.
 */

const DELEGATE = "0xE596096F4176b682E300d73963e7B04B383C1AA1";
const OWNER_A = {
  id: "0xCd62c554bdEF0501158Bd6513e0654cd3cc8ae88",
  label: "0xCd62c554bdEF0501158Bd6513e0654cd3cc8ae88",
  image: null,
};
const OWNER_B = {
  id: "0xc634457aD68b037E2D5aA1C10c3930d7e4E2d551",
  label: "wieedze.eth",
  image: null,
};
const TX = "0x0bc44698cfc2a62f8192e70b2ead6960f86946e130daaa64f217d598c3de5189";
const QUEST = {
  id: "0x1c60bb00c33f779d7cd88a90b3eb853bb52770839fe3adf29e88da82b0a918f8",
  label: "Give actionable feedback",
};
const CAST_AT = new Date("2026-12-06T10:00:00Z");

const vote = (
  id: string,
  owner: HistoryEvent["account"],
  over: Partial<HistoryEvent> = {},
): HistoryEvent => ({
  id,
  kind: "voted",
  item: { kind: "entry" },
  txHash: TX,
  at: CAST_AT,
  delegated: true,
  account: owner,
  amount: 1_000n,
  quest: QUEST,
  ...over,
});

/** Ten delegated votes, the two owners alternating. */
const cast = Array.from({ length: 10 }, (_, i) =>
  vote(`d-${i}`, i % 2 === 0 ? OWNER_A : OWNER_B),
);
/** An own vote of OWNER_B, later than the cast. */
const own = vote("own-1", OWNER_B, {
  txHash: `0x${"11".repeat(32)}`,
  delegated: false,
  at: new Date("2026-12-06T11:00:00Z"),
});
/** A submission of OWNER_B, earlier than the cast. */
const submitted = vote("submitted:t", OWNER_B, {
  kind: "submitted",
  txHash: `0x${"22".repeat(32)}`,
  delegated: false,
  at: new Date("2026-12-06T09:00:00Z"),
});

const castBy = { [TX]: DELEGATE };
const kinds = (items: HistoryItem<HistoryEvent>[]) =>
  items.map((i) => {
    if (i.kind === "cast") return `cast:${i.txHash}`;
    return i.kind === "batch"
      ? i.events.map((e) => e.id).join("+")
      : i.event.id;
  });

describe("groupHistory: one block per delegated cast (ADR 0024)", () => {
  it("folds the delegated votes of one transaction into one block, in the place of its newest vote", () => {
    const items = groupHistory([own, ...cast, submitted], {
      castBy,
      wallet: OWNER_B.id,
      redeemedTxs: [],
    });
    expect(kinds(items)).toEqual(["own-1", `cast:${TX}`, "submitted:t"]);
  });

  it("counts the voices as distinct owners, totals the amounts and names the delegate who sent the transaction", () => {
    const [block] = groupHistory(cast, {
      castBy,
      wallet: null,
      redeemedTxs: [],
    });
    expect(block).toMatchObject({
      kind: "cast",
      txHash: TX,
      delegate: DELEGATE,
      total: 10_000n,
      at: CAST_AT,
    });
    if (block.kind !== "cast") throw new Error("expected a cast");
    expect(block.owners).toEqual([OWNER_A, OWNER_B]);
    expect(block.quests).toEqual([QUEST]);
  });

  it("lists the detail grouped by owner, in the order owners first appear", () => {
    const [block] = groupHistory(cast, {
      castBy,
      wallet: null,
      redeemedTxs: [],
    });
    if (block.kind !== "cast") throw new Error("expected a cast");
    expect(block.votes.map((v) => v.account.id)).toEqual([
      ...Array(5).fill(OWNER_A.id),
      ...Array(5).fill(OWNER_B.id),
    ]);
    expect(block.votes.map((v) => v.id)).toEqual([
      "d-0",
      "d-2",
      "d-4",
      "d-6",
      "d-8",
      "d-1",
      "d-3",
      "d-5",
      "d-7",
      "d-9",
    ]);
  });

  it("matches owners and hashes whatever their case", () => {
    const mixed = [
      vote("d-0", OWNER_A),
      vote(
        "d-1",
        { ...OWNER_A, id: OWNER_A.id.toLowerCase() },
        { txHash: TX.toUpperCase().replace("0X", "0x") },
      ),
    ];
    const items = groupHistory(mixed, {
      castBy,
      wallet: null,
      redeemedTxs: [],
    });
    expect(items).toHaveLength(1);
    if (items[0].kind !== "cast") throw new Error("expected a cast");
    expect(items[0].owners).toHaveLength(1);
  });

  it("names every quest of a cast over several", () => {
    const other = { id: "0xq2", label: "Second quest" };
    const [block] = groupHistory(
      [vote("d-0", OWNER_A), vote("d-1", OWNER_A, { quest: other })],
      { castBy, wallet: null, redeemedTxs: [] },
    );
    if (block.kind !== "cast") throw new Error("expected a cast");
    expect(block.quests).toEqual([QUEST, other]);
  });

  it("takes the wallet as the delegate of a transaction it redeemed when the sender read failed", () => {
    const [block] = groupHistory(cast, {
      castBy: {},
      wallet: DELEGATE,
      redeemedTxs: [TX],
    });
    expect(block).toMatchObject({ kind: "cast", delegate: DELEGATE });
  });

  it("leaves the delegate unknown when neither the sender nor the logs give it", () => {
    const [block] = groupHistory(cast, {
      castBy: {},
      wallet: OWNER_A.id,
      redeemedTxs: [],
    });
    expect(block).toMatchObject({ kind: "cast", delegate: null });
  });

  it("keeps an event alone in its transaction as its own row", () => {
    const items = groupHistory([own, submitted], {
      castBy,
      wallet: OWNER_B.id,
      redeemedTxs: [],
    });
    expect(items).toEqual([
      { kind: "event", event: own },
      { kind: "event", event: submitted },
    ]);
  });
});

describe("groupHistory: one line per action (ADR 0170)", () => {
  const TX_1 = `0x${"33".repeat(32)}`;
  const TX_2 = `0x${"44".repeat(32)}`;
  const mine = (id: string, over: Partial<HistoryEvent> = {}) =>
    vote(id, OWNER_B, { txHash: TX_1, delegated: false, ...over });
  const group = (events: HistoryEvent[]) =>
    groupHistory(events, { castBy: {}, wallet: null, redeemedTxs: [] });

  it("folds a vote over several entries into one line, its flips among them, and adds up the amounts", () => {
    const [batch, ...rest] = group([
      mine("v-1"),
      mine("f-1", { kind: "flipped" }),
      mine("v-2"),
    ]);
    expect(rest).toEqual([]);
    if (batch.kind !== "batch") throw new Error("expected a batch");
    expect(batch.events.map((e) => e.id)).toEqual(["v-1", "f-1", "v-2"]);
    expect(batch.total).toBe(3_000n);
  });

  it("folds twenty values proposed together, which have no quest", () => {
    const values = Array.from({ length: 20 }, (_, i) =>
      mine(`value-${i}`, {
        kind: "submitted",
        item: { kind: "value" },
        quest: null,
      }),
    );
    const items = group(values);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "batch", events: values });
  });

  it("keeps apart what is another action: another transaction, account, deed, kind of item or quest", () => {
    const events = [
      mine("vote"),
      mine("later", { txHash: TX_2 }),
      mine("someone else", { account: OWNER_A }),
      mine("withdrawal", { kind: "withdrew" }),
      mine("on a value", { item: { kind: "value" }, quest: null }),
      mine("in another quest", { quest: { id: "0xq2", label: "Second" } }),
    ];
    expect(kinds(group(events))).toEqual(events.map((e) => e.id));
  });

  it("matches hashes and accounts whatever their case, and never folds a delegate's cast with an own vote", () => {
    const items = group([
      mine("v-1"),
      mine("v-2", {
        txHash: TX_1.toUpperCase().replace("0X", "0x"),
        account: { ...OWNER_B, id: OWNER_B.id.toLowerCase() },
      }),
      mine("cast", { delegated: true }),
    ]);
    expect(items.map((i) => i.kind)).toEqual(["batch", "cast"]);
  });

  it("places a line where its newest event was, and gives it the same id as events come in", () => {
    const before = group([mine("v-1"), own, mine("v-2")]);
    expect(kinds(before)).toEqual(["v-1+v-2", "own-1"]);
    const after = group([mine("v-0"), mine("v-1"), own, mine("v-2")]);
    const idOf = (items: typeof before) =>
      items[0].kind === "batch" ? items[0].id : null;
    expect(idOf(after)).toBe(idOf(before));
  });
});

describe("filterHistory: the chips of the History (ADR 0024)", () => {
  const history = (wallet: string) =>
    groupHistory([own, ...cast, submitted], {
      castBy,
      wallet,
      redeemedTxs: [],
    });

  it("All keeps every row", () => {
    expect(
      kinds(filterHistory(history(OWNER_B.id), "all", OWNER_B.id)),
    ).toEqual(["own-1", `cast:${TX}`, "submitted:t"]);
  });

  it("Mine keeps the personal rows: own votes and submissions, no cast", () => {
    expect(
      kinds(filterHistory(history(OWNER_B.id), "mine", OWNER_B.id)),
    ).toEqual(["own-1", "submitted:t"]);
  });

  it("Cast for me keeps the casts in which the wallet is an owner", () => {
    expect(
      kinds(
        filterHistory(history(OWNER_B.id), "for-me", OWNER_B.id.toLowerCase()),
      ),
    ).toEqual([`cast:${TX}`]);
    expect(
      filterHistory(history(OWNER_B.id), "for-others", OWNER_B.id),
    ).toEqual([]);
  });

  it("Cast for others keeps the casts the wallet sent as a delegate", () => {
    const items = groupHistory(cast, {
      castBy,
      wallet: DELEGATE,
      redeemedTxs: [TX],
    });
    expect(
      kinds(filterHistory(items, "for-others", DELEGATE.toLowerCase())),
    ).toEqual([`cast:${TX}`]);
    expect(filterHistory(items, "for-me", DELEGATE)).toEqual([]);
    expect(filterHistory(items, "mine", DELEGATE)).toEqual([]);
  });

  it("a cast the wallet sent for itself and others shows under both chips", () => {
    const self = [
      ...cast,
      vote("d-self", { id: DELEGATE, label: "", image: null }),
    ];
    const items = groupHistory(self, {
      castBy,
      wallet: DELEGATE,
      redeemedTxs: [TX],
    });
    expect(filterHistory(items, "for-others", DELEGATE)).toHaveLength(1);
    expect(filterHistory(items, "for-me", DELEGATE)).toHaveLength(1);
  });

  it('a delegate’s DA that votes its own and casts for others in one transaction: the own vote is a personal row, the rest a block (plan "Reading and attribution")', () => {
    // castBy holds the wallet behind the redeeming DA (delegated-votes.ts castByOf), never the browser key that sent the transaction
    const ownThroughDm = vote(
      "own-dm",
      { id: DELEGATE, label: "", image: null },
      { delegated: false },
    );
    const items = groupHistory([ownThroughDm, ...cast], {
      castBy,
      wallet: DELEGATE,
      redeemedTxs: [TX],
    });
    expect(kinds(items)).toEqual(["own-dm", `cast:${TX}`]);
    expect(kinds(filterHistory(items, "mine", DELEGATE))).toEqual(["own-dm"]);
    expect(kinds(filterHistory(items, "for-others", DELEGATE))).toEqual([
      `cast:${TX}`,
    ]);
    expect(filterHistory(items, "for-me", DELEGATE)).toEqual([]);
  });

  it("a cast with no known delegate is under no role chip but stays in All", () => {
    const items = groupHistory(cast, {
      castBy: {},
      wallet: DELEGATE,
      redeemedTxs: [],
    });
    expect(filterHistory(items, "for-others", DELEGATE)).toEqual([]);
    expect(filterHistory(items, "all", DELEGATE)).toHaveLength(1);
  });
});
