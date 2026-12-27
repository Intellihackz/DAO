import type { ReactNode } from "react";

import { INTUITION_NETWORKS } from "@intuition-box/core/intuition/network";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { Address } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
const read = async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retryDelay: 1 } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () => useDelegateReputation({ delegates: DELEGATES, isMember }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  const { of, isWhole } = result.current;
  return { atlas: of(ME).atlas, isWhole };
};

beforeEach(() => void ask.mockReset());

describe("What is said of someone, on both networks", () => {
  it("is the whole of it once both have answered", async () => {
    ask.mockResolvedValue(NOTHING_SAID);
    expect(await read()).toMatchObject({
      atlas: { trust: { accounts: [] } },
      isWhole: true,
    });
  });

  it("is still shown when one network fails, and isn’t the whole of it", async () => {
    ask.mockImplementation((url) =>
      url === INTUITION_NETWORKS.mainnet.graphqlUrl
        ? Promise.reject(new Error("429"))
        : Promise.resolve(NOTHING_SAID),
    );
    expect(await read()).toMatchObject({
      atlas: { trust: { accounts: [] } },
      isWhole: false,
    });
  });

  it("is nothing when both fail", async () => {
    ask.mockRejectedValue(new Error("503"));
    expect(await read()).toEqual({ atlas: undefined, isWhole: false });
  });
});
