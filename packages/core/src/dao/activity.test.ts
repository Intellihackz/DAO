// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ZodError } from "zod";

import type { GraphqlRequest } from "../quests/schedule";
import {
  claimActivity,
  claimsWhere,
  daoActivity,
  datesOf,
  ITEM_KINDS,
  itemKindOf,
  questActivity,
  readItemClaims,
} from "./activity";

const claim = (predicate: string | null, object: string | null) => ({
  predicate: { label: predicate },
  object: { label: object },
});

describe("itemKindOf", () => {
  it.each([
    ["best of", "Intuition.box Quest", "quest"],
    ["best of", "Give actionable feedback", "entry"],
    ["is value of", "intuition.box", "value"],
    ["is value of", "Intuition Box", "value"],
    ["is budget line of", "intuition.box", "budgetLine"],
    ["is member of", "intuition.box", "member"],
    ["is a member of", "Intuition Box", "member"],
    // a quest's dates are about the quest; the indexer labels a time so
    ["starts_on", "json object", "quest"],
    ["ends_on", "json object", "quest"],
  ])("reads (item, %s, %s) as a %s", (predicate, object, kind) => {
    expect(itemKindOf(claim(predicate, object))).toBe(kind);
  });

  it.each([
    ["is member of", "Another DAO"],
    ["is value of", "Give actionable feedback"],
    ["has tag", "intuition.box"],
    [null, "intuition.box"],
    ["best of", null],
  ])("knows nothing of (item, %s, %s)", (predicate, object) => {
    expect(itemKindOf(claim(predicate, object))).toBeUndefined();
  });

  it("knows nothing of a claim the indexer has not resolved", () => {
    expect(itemKindOf({ predicate: null, object: null })).toBeUndefined();
  });
});

describe("datesOf", () => {
  const date = (predicate: string, data: string | null) =>
    datesOf({ predicate: { label: predicate }, object: { data } });

  it("reads which of a quest's dates a claim gives", () => {
    expect(date("starts_on", "1796515200")).toEqual({
      start: new Date("2026-12-06T00:00:00Z"),
    });
    expect(date("ends_on", "1797206399")).toEqual({
      end: new Date("2026-12-13T23:59:59Z"),
    });
  });

  it("reads none from a date pinned before ADR 0002, from nothing, or from another claim", () => {
    expect(date("starts_on", "ipfs://bafkreidate")).toBeNull();
    expect(date("starts_on", null)).toBeNull();
    expect(date("best of", "1796515200")).toBeNull();
    expect(
      datesOf({ predicate: { label: "ends_on" }, object: null }),
    ).toBeNull();
  });
});

describe("readItemClaims", () => {
  const row = (id: string, predicate: string, object: string) => ({
    term_id: id,
    counter_term_id: `${id}-against`,
    created_at: "2026-12-15T09:16:00+00:00",
    creator_id: "0xzet",
    subject: { term_id: `atom-of-${id}`, label: "Open books", data: null },
    predicate: { label: predicate },
    object: { term_id: "dao", label: object },
  });

  it("reads every claim, past the rows the indexer returns at once", async () => {
    const rows = Array.from({ length: 251 }, (_, i) =>
      row(`claim-${i}`, "is value of", "intuition.box"),
    );
    const asked: unknown[] = [];
    const gql: GraphqlRequest = async (_query, variables) => {
      asked.push(variables.where);
      const offset = Number(variables.offset);
      return { triples: rows.slice(offset, offset + 250) };
    };
    const claims = await readItemClaims(gql);
    expect(claims).toHaveLength(251);
    expect(claims[0]).toEqual({
      kind: "value",
      id: "claim-0",
      counterId: "claim-0-against",
      creator: "0xzet",
      at: new Date("2026-12-15T09:16:00Z"),
      subject: { id: "atom-of-claim-0", label: "Open books", data: null },
      objectId: "dao",
    });
    expect(asked[0]).toEqual(claimsWhere(ITEM_KINDS));
  });

  it("leaves out a claim whose labels say nothing it knows", async () => {
    const gql: GraphqlRequest = async () => ({
      triples: [
        row("claim", "is value of", "Another DAO"),
        // not resolved by the indexer yet
        { ...row("new", "is value of", "intuition.box"), subject: null },
      ],
    });
    expect(await readItemClaims(gql)).toEqual([]);
  });

  it("rejects a response that is not a list of claims", async () => {
    await expect(
      readItemClaims(async () => ({ triples: [{ term_id: 1 }] })),
    ).rejects.toThrow(ZodError);
  });
});

describe("what a feed asks for", () => {
  const QUEST = "0xquest";
  const counted = { curve_id: { _eq: "1" } };

  const everything = {
    curveId: "1",
    kinds: ITEM_KINDS,
    claims: [],
    wallet: null,
    redeemedTxs: [],
  };

  it("asks for the stakes the app counts, on MultiVault's default curve, in every feed", () => {
    const reads = [
      questActivity(QUEST, { curveId: "1", isWhole: true }),
      claimActivity("0xclaim", { curveId: "1" }),
      ...daoActivity(everything),
    ];
    for (const { stakes } of reads) expect(stakes).toMatchObject(counted);
  });

  it("asks for a quest's entries alone, or for the whole quest", () => {
    const entries = {
      predicate: { label: { _eq: "best of" } },
      object_id: { _eq: QUEST },
    };
    expect(questActivity(QUEST, { curveId: "1", isWhole: false })).toEqual({
      stakes: { ...counted, term: { triple: entries } },
      claims: entries,
    });

    const proposal = {
      subject_id: { _eq: QUEST },
      predicate: { label: { _eq: "best of" } },
      object: { label: { _eq: "Intuition.box Quest" } },
    };
    // who claimed a date says nothing: who holds it does
    const dates = {
      subject_id: { _eq: QUEST },
      predicate: { label: { _in: ["starts_on", "ends_on"] } },
    };
    expect(questActivity(QUEST, { curveId: "1", isWhole: true })).toEqual({
      stakes: {
        ...counted,
        term: { triple: { _or: [entries, proposal, dates] } },
      },
      claims: { _or: [entries, proposal] },
    });
  });

  it("counts a quest's dates among the claims behind the quests", () => {
    const isQuest = {
      predicate: { label: { _eq: "best of" } },
      object: { label: { _eq: "Intuition.box Quest" } },
    };
    expect(claimsWhere(["quest"])).toEqual({
      _or: [
        {
          _or: [
            isQuest,
            {
              predicate: { label: { _in: ["starts_on", "ends_on"] } },
              subject: { as_subject_triples: isQuest },
            },
          ],
        },
      ],
    });
  });

  it("asks for both sides of one claim by its term ID", () => {
    expect(claimActivity("0xclaim", { curveId: "1" })).toEqual({
      stakes: {
        ...counted,
        term: { triple: { term_id: { _eq: "0xclaim" } } },
      },
      claims: { term_id: { _eq: "0xclaim" } },
    });
  });

  it("asks for the DAO's stakes by its claims' IDs, never by their labels, the quests apart from the rest", () => {
    const [quests, rest, ...others] = daoActivity({
      ...everything,
      claims: [
        { kind: "quest", id: "0xquest-claim" },
        { kind: "entry", id: "0xentry-claim" },
        { kind: "value", id: "0xvalue-claim" },
        { kind: "member", id: "0xmember-claim" },
      ],
    });
    expect(others).toEqual([]);
    expect(quests).toEqual({
      stakes: {
        ...counted,
        term: {
          triple: { term_id: { _in: ["0xquest-claim", "0xentry-claim"] } },
        },
      },
      claims: claimsWhere(["quest", "entry"]),
    });
    expect(rest).toEqual({
      stakes: {
        ...counted,
        term: {
          triple: { term_id: { _in: ["0xvalue-claim", "0xmember-claim"] } },
        },
      },
      claims: claimsWhere(["value", "member", "budgetLine"]),
    });
  });

  it("asks once for one kind, and for nothing of the others", () => {
    const reads = daoActivity({
      ...everything,
      kinds: ["value"],
      claims: [
        { kind: "value", id: "0xvalue-claim" },
        { kind: "member", id: "0xmember-claim" },
      ],
    });
    expect(reads).toEqual([
      {
        stakes: {
          ...counted,
          term: { triple: { term_id: { _in: ["0xvalue-claim"] } } },
        },
        claims: claimsWhere(["value"]),
      },
    ]);
  });

  it("keeps one wallet's part: what it staked, what was cast for it or by it, and what it proposed", () => {
    const wallet = "0x0478C3b20204AB3ab93241dFF3a04fA178Ae0F74";
    const reads = daoActivity({
      ...everything,
      wallet,
      redeemedTxs: ["0xcast"],
    });
    expect(reads).toHaveLength(2);
    for (const { stakes, claims } of reads) {
      expect(stakes).toMatchObject({
        _or: [
          { account_id: { _eq: wallet } },
          { deposit: { receiver_id: { _eq: wallet } } },
          { deposit: { transaction_hash: { _in: ["0xcast"] } } },
        ],
      });
      expect(claims).toMatchObject({ creator_id: { _eq: wallet } });
    }
  });
});
