import type { Hex } from "viem";
import { describe, expect, it } from "vitest";

import {
  carryOver,
  heldShares,
  heldVote,
  isSameVote,
  leaveAlone,
  planVote,
  type Vote,
} from "./plan-vote";
import type { ClaimSide, VoteItem } from "./types";

const TRUST = 10n ** 18n;
/** A hundredth of a TRUST, which is also the minimum deposit. */
const CENT = TRUST / 100n;

/** A claim, with what is held on it at a share price of 1 unless told otherwise. */
const claim = (
  name: string,
  held?: { side: ClaimSide; wei: bigint; shares?: bigint },
) =>
  ({
    id: `0x${name}` as Hex,
    counterTermId: `0x${name}no` as Hex,
    subject: name,
    positionDirection: held?.side,
    userPosition: held?.wei.toString(),
    userShares: (held?.shares ?? held?.wei)?.toString(),
    // only the fields the plan reads
  }) as VoteItem;
const held = (wei: bigint, side: ClaimSide = "for") => ({ side, wei });

const plan = (items: VoteItem[], vote: Vote, from?: Vote) =>
  planVote({ items, vote, from, minDeposit: CENT });
/** What is sent, with the claims' names in place of their terms. */
const sent = ({ redeems, deposits }: ReturnType<typeof plan>) => ({
  out: redeems.map(({ termId, shares }) => [termId.slice(2), shares]),
  in: deposits.map(({ termId, assets }) => [termId.slice(2), assets]),
});
const NOTHING = { out: [], in: [] };

/** What is held on a claim, FOR above 0 and AGAINST under it, in TRUST. */
const holds = ({ positionDirection, userPosition }: VoteItem) =>
  (Number(userPosition ?? 0) / 1e18) *
  (positionDirection === "against" ? -1 : 1);
/** For made-up votes, the same on every run. */
const dice = (seed: number) => {
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const oneOf = <T>(list: readonly T[]) =>
    list[Math.floor(random() * list.length)];
  return { random, oneOf };
};

describe("heldVote", () => {
  it("is the total held, and each claim's share of it", () => {
    const vote = heldVote([
      claim("a", held(3n * TRUST)),
      claim("b", held(TRUST, "against")),
      claim("c"),
    ]);
    expect(vote.total).toBe("4");
    expect(vote.split).toEqual({ "0xa": 75, "0xb": -25 });
  });

  it("starts at the minimum while nothing is held", () => {
    expect(heldVote([claim("a")])).toEqual({
      total: "0.01",
      split: {},
      shares: {},
      key: "",
    });
  });

  it("is another one once shares move, and the same as their price does", () => {
    const key = (wei: bigint, shares: bigint, side: ClaimSide = "for") =>
      heldVote([claim("a", { side, wei, shares })]).key;
    expect(key(TRUST, TRUST)).toBe(key(2n * TRUST, TRUST));
    expect(key(TRUST, TRUST)).not.toBe(key(TRUST, 2n * TRUST));
    expect(key(TRUST, TRUST)).not.toBe(key(TRUST, TRUST, "against"));
  });
});

describe("heldShares", () => {
  it("is what is held on both sides of every claim, nothing too, in shares", () => {
    expect(
      heldShares([
        claim("a", { side: "for", wei: 3n * TRUST, shares: 7n }),
        claim("b", { side: "against", wei: TRUST, shares: 5n }),
        claim("c"),
      ]),
    ).toEqual([
      { termId: "0xa", shares: 7n },
      { termId: "0xano", shares: 0n },
      { termId: "0xb", shares: 0n },
      { termId: "0xbno", shares: 5n },
      { termId: "0xc", shares: 0n },
      { termId: "0xcno", shares: 0n },
    ]);
  });
});

describe("planVote", () => {
  it("stakes each share of a first vote", () => {
    expect(
      sent(
        plan([claim("a"), claim("b"), claim("c")], {
          total: "0.5",
          split: { "0xa": 60, "0xb": -40 },
        }),
      ),
    ).toEqual({
      out: [],
      in: [
        ["a", 30n * CENT],
        ["bno", 20n * CENT],
      ],
    });
  });

  it("sends the differences with the vote held, and flips in two steps", () => {
    const items = [
      claim("up", held(TRUST)),
      claim("down", { side: "for", wei: 2n * TRUST, shares: TRUST }),
      claim("flip", held(TRUST)),
      claim("out", held(TRUST, "against")),
    ];
    const result = plan(
      items,
      { total: "5", split: { "0xup": 40, "0xdown": 20, "0xflip": -40 } },
      heldVote(items),
    );
    expect(sent(result)).toEqual({
      out: [
        // half of what it is worth is half of its shares
        ["down", TRUST / 2n],
        ["flip", "max"],
        ["outno", "max"],
      ],
      in: [
        ["up", TRUST],
        ["flipno", 2n * TRUST],
      ],
    });
    expect([result.withdrawals, result.flips]).toEqual([2, 1]);
    // each withdrawal says what its shares are worth
    expect(result.redeems.map(({ assets }) => assets)).toEqual([
      TRUST,
      TRUST,
      TRUST,
    ]);
  });

  describe("without an amount", () => {
    const items = [claim("a", held(TRUST)), claim("b", held(TRUST))];

    it.each(["", " ", "0", ".", "5 5", "abc", "-1"])(
      "sends nothing for “%s”, and withdraws nothing",
      (total) => {
        const result = plan(items, { ...heldVote(items), total });
        expect(result.isAmountMissing).toBe(true);
        expect(sent(result)).toEqual(NOTHING);
        expect(result.notes).toEqual({});
      },
    );

    it("still withdraws what has no share left, which needs none", () => {
      const result = plan(items, { total: "", split: {} }, heldVote(items));
      expect(result.isAmountMissing).toBe(false);
      expect(sent(result).out).toEqual([
        ["a", "max"],
        ["b", "max"],
      ]);
    });
  });

  describe("with a stake under the minimum", () => {
    it("names it, and the total that carries the split", () => {
      const result = plan([claim("a"), claim("b")], {
        total: "0.02",
        split: { "0xa": 60, "0xb": -40 },
      });
      expect(result.tooSmall).toEqual([{ id: "0xb", isHeld: false }]);
      expect(result.needed).toBe((5n * CENT) / 2n);
      expect(result.notes["0xb"].text).toBe("Under the 0.01 tTRUST minimum");
    });

    it("counts a stake added to one held, which MultiVault takes on its own", () => {
      // three stakes of the minimum, less its fee, split again
      const small = held((99n * CENT) / 100n);
      const items = [claim("a", small), claim("b", small), claim("c", small)];
      const from = heldVote(items);
      const vote = {
        total: from.total,
        split: { "0xa": 50, "0xb": 30, "0xc": 20 },
      };
      const result = plan(items, vote, from);
      expect(result.tooSmall).toEqual([{ id: "0xa", isHeld: true }]);
      expect(result.notes["0xa"].text).toBe(
        "Adds less than the 0.01 tTRUST minimum",
      );
      // the total for a alone would make b and c too small in turn
      const raised = plan(items, { ...vote, total: "0.0995" }, from);
      expect(result.needed).toBe((995n * CENT) / 100n);
      expect(raised.tooSmall).toEqual([]);
      expect(raised.deposits).toHaveLength(3);
    });

    it("doesn't take out the side held for a side it can't stake on", () => {
      const items = [claim("a", held(2n * TRUST))];
      const result = plan(
        items,
        { total: "2", split: { "0xa": -0.3 } },
        heldVote(items),
      );
      expect(result.tooSmall).toEqual([{ id: "0xa", isHeld: true }]);
      expect(sent(result)).toEqual(NOTHING);
    });

    it.each([
      { "0xa": 33.33, "0xb": 33.33, "0xc": 33.34 },
      { "0xa": 97.17, "0xb": 2.17, "0xc": 0.66 },
      { "0xa": 99.98, "0xb": -0.01, "0xc": 0.01 },
    ])("carries any split at the total it asks for: %o", (split) => {
      const items = [claim("a"), claim("b"), claim("c")];
      const { needed } = plan(items, { total: "0.01", split });
      const total = (Number(needed) / 1e18).toString();
      expect(plan(items, { total, split }).tooSmall).toEqual([]);
      expect(plan(items, { total, split }).deposits).toHaveLength(3);
    });
  });

  describe("on a vote left as it was", () => {
    it("has nothing to send, the smallest stake beside the largest", () => {
      const items = [claim("a", held(5000n * TRUST)), claim("b", held(CENT))];
      const vote = heldVote(items);
      expect(sent(plan(items, vote, vote))).toEqual(NOTHING);
      expect(sent(plan(items, vote))).toEqual(NOTHING);
    });

    it("has nothing to send either once its price moved", () => {
      const from = heldVote([claim("a", held(TRUST)), claim("b", held(TRUST))]);
      const later = [
        claim("a", { side: "for", wei: (106n * TRUST) / 100n, shares: TRUST }),
        claim("b", { side: "for", wei: (94n * TRUST) / 100n, shares: TRUST }),
      ];
      expect(sent(plan(later, from, from))).toEqual(NOTHING);
    });

    it("leaves alone a claim held since, that nobody touched", () => {
      const from = heldVote([claim("a", held(TRUST))]);
      const vote = { total: "3", split: { "0xa": 100 } };
      const result = plan(
        [claim("a", held(TRUST)), claim("b", held(TRUST))],
        vote,
        from,
      );
      expect(sent(result)).toEqual({ out: [], in: [["a", 2n * TRUST]] });
    });

    it("moves only the claim that was changed", () => {
      const items = [claim("a", held(TRUST)), claim("b", held(TRUST))];
      const from = heldVote(items);
      const result = plan(
        items,
        { ...from, split: { ...from.split, "0xa": 25 } },
        from,
      );
      expect(sent(result)).toEqual({ out: [["a", TRUST / 2n]], in: [] });
    });

    it("takes a small change to a large stake for one", () => {
      const items = [claim("a", held(500n * TRUST))];
      const from = heldVote(items);
      const to = (total: string) => sent(plan(items, { ...from, total }, from));
      expect(to("501").in).toEqual([["a", TRUST]]);
      expect(to("497").out).toEqual([["a", 3n * TRUST]]);
    });
  });

  it("ends on the vote shown, whatever was held before", () => {
    const { oneOf } = dice(20261223);
    let sentVotes = 0;
    for (let run = 0; run < 2000; run++) {
      const items = ["a", "b", "c"].map((name) => {
        const cents = oneOf([0, 1, 2, 60, 4700, 9_000_000]);
        const side = oneOf(["for", "against"] as const);
        return claim(
          name,
          cents ? held(BigInt(cents) * CENT, side) : undefined,
        );
      });
      const shares = items.map(() => oneOf([0, 0.5, 10, 25, 33.33, -7, -30]));
      const split = Object.fromEntries(items.map((c, i) => [c.id, shares[i]]));
      const from = heldVote(items);
      const total = oneOf([from.total, "0.05", "3", "120", "250000"]);
      const result = plan(items, { total, split }, from);
      if (result.tooSmall.length > 0) continue;

      sentVotes++;
      expect(result.deposits.every((d) => d.assets >= CENT)).toBe(true);
      items.forEach((item, i) => {
        let ends = holds(item);
        for (const { termId, shares: out, assets } of result.redeems) {
          if (termId !== item.id && termId !== item.counterTermId) continue;
          const part =
            out === "max" ? 1 : Number(out) / Number(item.userShares);
          // the amount it says is what these shares are worth
          expect(Number(assets) / 1e18).toBeCloseTo(
            Math.abs(holds(item)) * part,
            6,
          );
          ends *= 1 - part;
        }
        for (const { termId, assets } of result.deposits) {
          if (termId === item.id) ends += Number(assets) / 1e18;
          if (termId === item.counterTermId) ends -= Number(assets) / 1e18;
        }
        const shown = (Number(total) * shares[i]) / 100;
        // a thousandth of a stake is left alone
        const slack = Math.abs(shown) * 0.0011 + 1e-5;
        expect(Math.abs(ends - shown)).toBeLessThanOrEqual(slack);
      });
    }
    expect(sentVotes).toBeGreaterThan(1000);
  });

  it.each([
    ["0.02", CENT],
    ["20", 10n * TRUST],
  ])(
    "doesn't add back the fee of a vote of %s that landed from a perspective",
    (total, stake) => {
      const landed = held((99n * stake) / 100n);
      const vote = { total, split: { "0xa": 50, "0xb": 50 } };
      const items = [claim("a", landed), claim("b", landed)];
      expect(sent(plan(items, vote))).toEqual(NOTHING);
    },
  );
});

describe("carryOver", () => {
  /** What a vote stakes on each claim, in TRUST, AGAINST under 0. */
  const stakes = ({ total, split }: Vote) =>
    Object.fromEntries(
      Object.entries(split).flatMap(([id, share]) => {
        const stake = Math.round(Number(total) * share * 1e4) / 1e6;
        return stake ? [[id.slice(2), stake]] : [];
      }),
    );
  const carried = (before: VoteItem[], vote: Vote, after: VoteItem[]) =>
    carryOver(vote, heldVote(before), heldVote(after));

  it("has a claim nobody touched as it is held now, and the total with it", () => {
    const { vote, from } = carried(
      [claim("a"), claim("b")],
      { total: "5", split: { "0xa": 100 } },
      [claim("a"), claim("b", held(TRUST, "against"))],
    );
    expect(vote.total).toBe("6");
    expect(stakes(vote)).toEqual({ a: 5, b: -1 });
    expect(stakes(from)).toEqual({ b: -1 });
  });

  it("takes out one that was redeemed elsewhere, and keeps the total", () => {
    const two = held(2n * TRUST);
    const { vote } = carried(
      [claim("a", two), claim("b", two)],
      { total: "4", split: { "0xa": 25, "0xb": 50 } },
      [claim("a", two), claim("b")],
    );
    expect(vote.total).toBe("4");
    expect(stakes(vote)).toEqual({ a: 1 });
  });

  it("gives a stake made elsewhere the room that is left, before it raises the total", () => {
    const more = (split: Vote["split"]) =>
      carried([claim("a"), claim("b")], { total: "5", split }, [
        claim("a"),
        claim("b", held(2n * TRUST)),
      ]).vote;
    expect(more({ "0xa": 60 })).toEqual({
      total: "5",
      split: { "0xa": 60, "0xb": 40 },
    });
    expect(more({ "0xa": 80 }).total).toBe("6");
    expect(stakes(more({ "0xa": 80 }))).toEqual({ a: 4, b: 2 });
  });

  it("keeps what was set on a claim, whatever became of it", () => {
    const vote = { total: "8", split: { "0xa": 75, "0xb": -25 } };
    const after = [claim("a", held(TRUST)), claim("b", held(TRUST))];
    const next = carried([claim("a"), claim("b")], vote, after);
    expect(next.vote).toEqual(vote);
    expect(stakes(next.from)).toEqual({ a: 1, b: 1 });
  });

  it("keeps the total as typed when only the price of a claim moved", () => {
    const vote = { total: "8", split: { "0xa": 25, "0xb": 75 } };
    const { vote: next, from } = carried(
      [claim("a", held(2n * TRUST)), claim("b")],
      vote,
      [
        claim("a", { side: "for", wei: 3n * TRUST, shares: 2n * TRUST }),
        claim("b", held(TRUST)),
      ],
    );
    expect(next).toEqual(vote);
    // a is still left alone
    expect(stakes(from)).toEqual({ a: 2, b: 1 });
  });

  it("leaves alone a claim that got its stake, less a fee", () => {
    const got = held((9875n * TRUST) / 2000n);
    const items = [claim("a", got), claim("b")];
    const set = { total: "8", split: { "0xa": 62.5, "0xb": 37.5 } };
    const { vote, from } = carried([claim("a"), claim("b")], set, items);
    expect(vote).toEqual(set);
    expect(sent(plan(items, vote, from)).in.map(([name]) => name)).toEqual([
      "b",
    ]);
  });

  it("stays as it is when nothing is new", () => {
    const now = heldVote([claim("a", held(TRUST)), claim("b", held(CENT))]);
    const vote = { total: "3.50", split: { "0xa": 33.33, "0xb": -66.67 } };
    const once = carryOver(vote, heldVote([]), now);
    expect(once.vote).toEqual(vote);
    expect(carryOver(once.vote, once.from, now)).toEqual(once);
  });

  it("never has a vote send anything on a claim nobody touched", () => {
    const { random, oneOf } = dice(20261224);
    const anyHeld = () => {
      const cents = oneOf([0, 0, 1, 60, 4700, 9_000_000]);
      return cents
        ? held(BigInt(cents) * CENT, oneOf(["for", "against"] as const))
        : undefined;
    };

    const names = ["a", "b", "c", "d"];
    const wrong: object[] = [];
    /** How many of the claims nobody touched ended up with another holding. */
    let changedElsewhere = 0;
    for (let run = 0; run < 2000; run++) {
      const before = names.map((name) => claim(name, anyHeld()));
      const from = heldVote(before);
      const shares = names.map((name) =>
        random() < 0.4
          ? oneOf([0, 1.5, 12.34, -20])
          : (from.split[`0x${name}`] ?? 0),
      );
      const vote: Vote = {
        total: from.total,
        split: Object.fromEntries(names.map((n, i) => [`0x${n}`, shares[i]])),
      };
      const after = before.map((item, i) =>
        random() < 0.5 ? claim(names[i], anyHeld()) : item,
      );
      const now = heldVote(after);
      const next = carryOver(vote, from, now);
      const { redeems, deposits } = plan(after, next.vote, next.from);
      const isSent = new Set([...redeems, ...deposits].map((r) => r.label));

      // a total is shared in a billion parts
      const totals = [vote, now, next.vote].map(({ total }) => Number(total));
      const slack = Math.max(...totals) * 2e-9 + 2e-6;
      names.forEach((name, i) => {
        const set = (Number(vote.total) * shares[i]) / 100;
        const [was, is] = [holds(before[i]), holds(after[i])];
        const shows =
          (Number(next.vote.total) * next.vote.split[`0x${name}`]) / 100;
        const isUntouched = shares[i] === (from.split[`0x${name}`] ?? 0);
        const isReached = is !== was && Math.abs(is - set) <= Math.abs(is) / 50;
        if (isUntouched && is !== was) changedElsewhere++;
        if (
          ((isUntouched || isReached) && isSent.has(name)) ||
          Math.abs(shows - (isUntouched ? is : set)) > slack
        )
          wrong.push({ run, name, was, set, is, shows });
      });
    }
    expect(wrong).toEqual([]);
    expect(changedElsewhere).toBeGreaterThan(1000);
  });
});

describe("isSameVote", () => {
  const vote = { total: "4", split: { "0xa": 33.3333, "0xb": -25 } };
  it.each<[string, Vote, boolean]>([
    ["as it is", vote, true],
    [
      "rounded by a visit of its field",
      { total: "4.0", split: { "0xa": 33.33, "0xb": -25, "0xc": 0 } },
      true,
    ],
    ["with another total", { ...vote, total: "5" }, false],
    ["while its total is typed again", { ...vote, total: "" }, false],
    [
      "with another share",
      { ...vote, split: { "0xa": 33.34, "0xb": -25 } },
      false,
    ],
    [
      "with a side switched",
      { ...vote, split: { "0xa": 33.33, "0xb": 25 } },
      false,
    ],
    [
      "with one more claim",
      { ...vote, split: { ...vote.split, "0xc": 0.01 } },
      false,
    ],
  ])("tells a vote %s", (_, other, isSame) => {
    expect(isSameVote(vote, other)).toBe(isSame);
    expect(isSameVote(other, vote)).toBe(isSame);
  });
});

describe("leaveAlone", () => {
  it("has one claim as it is held again, at another total too", () => {
    const from = heldVote([
      claim("a", held(3n * TRUST)),
      claim("b", held(TRUST)),
    ]);
    const vote = { total: "8", split: { "0xa": 90, "0xb": 5 } };
    expect(leaveAlone(vote, from, "0xa")).toEqual({
      total: "8",
      split: { "0xa": 37.5, "0xb": 5 },
    });
  });
});
