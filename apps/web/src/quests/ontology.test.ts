import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useQuestWrites } from "./ontology";

const ADMIN = "0x868fE5943fc9F1f515b72601951eFA20B693Daf0";
const QUEST = "0x71";
/** The labels the graph has an atom for. */
const ATOMS: Record<string, string> = {
  starts_on: "0x51",
  ends_on: "0xe1",
  "total cash prize": "0xc1",
  "250 USDC": "0xa1",
};
const START_CLAIM = {
  subjectId: QUEST,
  predicateId: "0x51",
  objectId: "0x01",
};

const plan = vi.fn<(client: object, request: object) => Promise<object>>();
const pin = vi.fn<(thing: object) => Promise<object>>();
const ensureAtoms = vi.fn<(uris: string[]) => Promise<object>>();
const ensureTriples = vi.fn<(triples: object[]) => Promise<object>>();
const depositBatch = vi.fn<(items: object[]) => Promise<object>>();
const redeemBatch = vi.fn<(items: object[]) => Promise<object>>();

vi.mock("wagmi", () => ({ usePublicClient: () => ({}) }));
vi.mock("@intuition-box/core/intuition/atoms", () => ({
  findCanonicalAtomByLabel: async (label: string) =>
    ATOMS[label] ? { term_id: ATOMS[label] } : null,
}));
vi.mock("@intuition-box/core/quests/schedule", () => ({
  findHeldScheduleTriples: async () => ["0x0d"],
  planDateSchedule: (client: object, request: object) => plan(client, request),
}));
vi.mock("@/intuition/ipfs-utils", () => ({
  hashDataToIPFS: (thing: object) => pin(thing),
}));
vi.mock("@/intuition/multivault", () => ({
  useMultivault: () => ({
    requireAccount: async () => ADMIN,
    atomIdFromUri: async (uri: string) => `id of ${uri}`,
    ensureAtoms,
    ensureTriples,
    depositBatch,
    redeemBatch,
  }),
}));

const schedule = (reward: { amount: number; unit: string } | null) =>
  renderHook(() => useQuestWrites()).result.current.scheduleQuest(QUEST, {
    start: "2026-12-28",
    end: "2027-01-03",
    reward,
  });

beforeEach(() => {
  vi.clearAllMocks();
  plan.mockResolvedValue({
    atoms: ["1798416000", "1799020799"],
    create: [START_CLAIM],
    stake: 10n,
    stakes: ["0x5c"],
    redeem: [],
  });
  pin.mockResolvedValue({ ipfsHash: "ipfs://pinned" });
  for (const write of [ensureAtoms, ensureTriples, depositBatch, redeemBatch])
    write.mockResolvedValue({ hash: "0xhash" });
});

describe("scheduleQuest: an admin's dates and reward (ADRs 0002, 0009-0011)", () => {
  it("plans the days for the admin, then creates the dates, the claims and the stakes", async () => {
    await schedule({ amount: 250, unit: "USDC" });
    expect(plan.mock.calls[0][1]).toMatchObject({
      questId: QUEST,
      admin: ADMIN,
      startsOnId: "0x51",
      endsOnId: "0xe1",
      startDay: "2026-12-28",
      endDay: "2027-01-03",
      previous: ["0x0d"],
    });
    expect(ensureAtoms).toHaveBeenCalledExactlyOnceWith([
      "1798416000",
      "1799020799",
    ]);
    expect(ensureTriples).toHaveBeenCalledExactlyOnceWith([
      START_CLAIM,
      { subjectId: QUEST, predicateId: "0xc1", objectId: "0xa1" },
    ]);
    expect(depositBatch).toHaveBeenCalledExactlyOnceWith([
      { termId: "0x5c", assets: 10n },
    ]);
    expect(pin).not.toHaveBeenCalled();
    expect(redeemBatch).not.toHaveBeenCalled();
  });

  it("pins a reward no quest has had yet, and creates it with the dates", async () => {
    await schedule({ amount: 1500, unit: "TRUST" });
    expect(pin).toHaveBeenCalledExactlyOnceWith({ name: "1500 TRUST" });
    expect(ensureAtoms).toHaveBeenCalledExactlyOnceWith([
      "ipfs://pinned",
      "1798416000",
      "1799020799",
    ]);
    expect(ensureTriples.mock.calls[0][0][1]).toEqual({
      subjectId: QUEST,
      predicateId: "0xc1",
      objectId: "id of ipfs://pinned",
    });
  });

  it("claims no second reward when one is already set", async () => {
    await schedule(null);
    expect(ensureTriples).toHaveBeenCalledExactlyOnceWith([START_CLAIM]);
  });

  it("redeems the admin's earlier dates of the quest last", async () => {
    plan.mockResolvedValue({
      atoms: [],
      create: [],
      stake: 10n,
      stakes: [],
      redeem: ["0x0d"],
    });
    await schedule(null);
    expect(depositBatch).not.toHaveBeenCalled();
    expect(redeemBatch).toHaveBeenCalledExactlyOnceWith([
      { termId: "0x0d", shares: "max" },
    ]);
  });
});
