import { renderHook } from "@testing-library/react";
import { getAddress } from "viem";
import { describe, expect, it, vi } from "vitest";

import type { ActivityEvent, StakeEvent } from "./use-activity-feed";
import { useActivityLines } from "./use-activity-lines";

const ACTOR = getAddress("0xa0a0000000000000000000000000000000000001");
const DELEGATE = getAddress("0xb0b0000000000000000000000000000000000002");
const TX = "0x" + "1".repeat(64);

const askedNames = vi.fn<(accounts: readonly string[]) => void>();
vi.mock("@/members/use-account-names", () => ({
  useAccountNames: (accounts: readonly string[]) => {
    askedNames(accounts);
    return {
      nameOf: (a: string) => a,
      imageOf: (a: string) =>
        a === DELEGATE
          ? "https://metadata.ens.domains/mainnet/avatar/delegate.box"
          : null,
      hasName: () => false,
    };
  },
}));
vi.mock("@/quests/standings", () => ({
  useQuestMembers: () => ({ members: [] }),
}));
const feed = vi.hoisted(() => ({ events: [] as ActivityEvent[] }));
vi.mock("./use-activity-feed", () => ({
  useActivityFeed: () => ({
    events: feed.events,
    loading: false,
    status: "live",
    freshIds: new Set<string>(),
    redeemedTxs: [TX],
  }),
}));
vi.mock("./use-redeemers", () => ({
  useRedeemers: () => ({ [TX]: DELEGATE }),
}));

const ACTOR_IMAGE = "https://metadata.ens.domains/mainnet/avatar/actor.box";

const event = (over: Partial<StakeEvent> = {}): StakeEvent => ({
  id: "event-1",
  kind: "voted",
  side: "for",
  claimId: "claim-1",
  item: { kind: "value", id: "0xvalue", label: "Open books", address: null },
  at: new Date("2026-12-06T10:00:00Z"),
  txHash: `0x${"2".repeat(64)}`,
  account: { id: ACTOR, label: "actor.box", image: ACTOR_IMAGE },
  delegated: false,
  quest: null,
  amount: 1n,
  ...over,
});

describe("useActivityLines: account pictures", () => {
  it("reads only redeemers, and takes each actor’s picture from the event", () => {
    feed.events = [event()];
    const { result } = renderHook(() => useActivityLines({}));
    expect(askedNames).toHaveBeenCalledWith([DELEGATE]);
    expect(askedNames).not.toHaveBeenCalledWith([ACTOR]);
    expect(result.current.imageOf(ACTOR)).toBe(ACTOR_IMAGE);
    expect(result.current.imageOf(DELEGATE)).toBe(
      "https://metadata.ens.domains/mainnet/avatar/delegate.box",
    );
  });
});
