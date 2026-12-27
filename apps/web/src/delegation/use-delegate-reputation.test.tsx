import type { ReactNode } from "react";

import { INTUITION_NETWORKS } from "@intuition-box/core/intuition/network";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Address } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useDelegateReputation } from "./use-delegate-reputation";

const ME: Address = "0xa0a0000000000000000000000000000000000001";
const DELEGATES = [ME];
const isMember = () => false;

const ask = vi.fn<(url: string) => Promise<object>>();
vi.mock("@intuition-box/core/intuition/graphql", () => ({
  gqlRequest: (_query: string, _variables: object, url: string) => ask(url),
}));
// no chain here: who carries a voice isn't read
vi.mock("./use-delegation-env", () => ({
  DELEGATION_KEY: ["delegation"],
  DELEGATION_QUERY: {},
  useDelegationEnv: () => ({ deployment: { kind: "none" } }),
}));

const NOTHING_SAID = { relations: [], attributes: [] };
const open = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retryDelay: 1 } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(
    () => useDelegateReputation({ delegates: DELEGATES, isMember }),
    { wrapper },
  );
};
const read = async () => {
  const { result } = open();
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  const { of, isWhole } = result.current;
  return { atlas: of(ME).atlas, isWhole };
};

/** Mainnet refuses, and testnet answers. */
const refuseHalf = () =>
  ask.mockImplementation((url) =>
    url === INTUITION_NETWORKS.mainnet.graphqlUrl
      ? Promise.reject(new Error("429"))
      : Promise.resolve(NOTHING_SAID),
  );

beforeEach(() => void ask.mockReset());
afterEach(() => void vi.useRealTimers());

describe("What is said of someone, on both networks", () => {
  it("is the whole of it once both have answered", async () => {
    ask.mockResolvedValue(NOTHING_SAID);
    expect(await read()).toMatchObject({
      atlas: { trust: { accounts: [] } },
      isWhole: true,
    });
  });

  it("is still shown when one network fails, and isn’t the whole of it", async () => {
    refuseHalf();
    expect(await read()).toMatchObject({
      atlas: { trust: { accounts: [] } },
      isWhole: false,
    });
  });

  it("is asked again, in a minute for the half that is missing and sooner for all of it", async () => {
    vi.useFakeTimers();
    refuseHalf();
    const { result } = open();
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    await pass(100);
    expect(result.current.isWhole).toBe(false);
    ask.mockResolvedValue(NOTHING_SAID);
    await pass(59_000);
    expect(result.current.isWhole).toBe(false);
    await pass(1_000);
    expect(result.current.isWhole).toBe(true);

    ask.mockRejectedValue(new Error("503"));
    const other = open();
    await pass(100);
    expect(other.result.current.of(ME).atlas).toBeUndefined();
    ask.mockResolvedValue(NOTHING_SAID);
    await pass(20_000);
    expect(other.result.current.isWhole).toBe(true);
  });

  it("is nothing when both fail", async () => {
    ask.mockRejectedValue(new Error("503"));
    expect(await read()).toEqual({ atlas: undefined, isWhole: false });
  });
});
