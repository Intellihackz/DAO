import type { ReactNode } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useDaoClaims } from "@/dao/dao-claims";
import { useMembershipClaims } from "@/members/members";
import { useQuestTriples } from "@/quests/use-quest-triples";

const ME = "0x43Ae4ea9CAB2f1b20E9d9874D2882dab152E2024";

const request = vi.fn<() => Promise<object>>();
vi.mock("@intuition-box/core/intuition/graphql", () => ({
  gqlRequest: () => request(),
  gqlSubscribe: () => () => {},
  toLiveSubscriptions: () => [],
}));
vi.mock("@/intuition/multivault", () => ({
  useCurveId: () => "1",
  useMultivault: () => ({}),
}));

/** Reads it for a list, then for an item opened beside it, and counts the requests. */
const readTwice = async (useRead: () => unknown) => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  renderHook(useRead, { wrapper });
  await waitFor(() => expect(client.isFetching()).toBe(0));
  renderHook(useRead, { wrapper });
  await waitFor(() => expect(client.isFetching()).toBe(0));
  return request.mock.calls.length;
};

beforeEach(() => {
  request.mockReset().mockResolvedValue({ triples: [] });
});

// a stake is planned from what the wallet holds, and a live update can be lost
describe.each<[string, (userAddress?: string) => unknown]>([
  [
    "a quest's entries, or the proposals",
    (userAddress) => useQuestTriples({ questId: "0x1", userAddress }),
  ],
  [
    "the values and the budget lines",
    (userAddress) => useDaoClaims("value", userAddress),
  ],
  ["the memberships", (userAddress) => useMembershipClaims(userAddress)],
])("The stakes on %s", (_, useRead) => {
  it("are read again where a connected wallet can stake", async () => {
    expect(await readTwice(() => useRead(ME))).toBe(2);
  });

  it("are read once for a visitor, who holds none", async () => {
    expect(await readTwice(() => useRead())).toBe(1);
  });
});
