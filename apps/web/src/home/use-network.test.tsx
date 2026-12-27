import type { ReactNode } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { refreshAfterTx } from "@/intuition/indexer";

import { useLatestStakes, usePulse, useWorth } from "./use-network";

const ME = "0x00000000000000000000000000000000000000Aa";
const worth = vi.fn<() => Promise<object>>();
vi.mock("@intuition-box/core/intuition/worth", () => ({
  readWorth: () => worth(),
}));
const pulse = vi.fn<() => Promise<object>>();
vi.mock("@intuition-box/core/intuition/pulse", () => ({
  readPulse: () => pulse(),
}));

const stakes = vi.fn<() => Promise<object[]>>();
vi.mock("@intuition-box/core/intuition/stakes-of", () => ({
  readLatestStakes: () => stakes(),
}));

const setup = () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
};
afterEach(() => void vi.useRealTimers());

describe("What the home reads of the network", () => {
  it("asks again by itself for what couldn’t be read", async () => {
    vi.useFakeTimers();
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    pulse.mockRejectedValue(new Error("Failed to fetch"));
    stakes.mockRejectedValue(new Error("Failed to fetch"));
    const { result } = renderHook(
      () => [usePulse(), useLatestStakes()],
      setup(),
    );
    // each is tried twice, a second apart
    await pass(1_100);
    expect(result.current.map(({ error }) => !!error)).toEqual([true, true]);
    pulse.mockResolvedValue({ days: [] });
    stakes.mockResolvedValue([]);
    await pass(20_000);
    expect(result.current.map(({ data }) => data)).toEqual([{ days: [] }, []]);
    pulse.mockClear();
  });

  it("reads what one’s stakes are worth again after a stake, and not the whole network", async () => {
    const { client, wrapper } = setup();
    worth.mockResolvedValue({ assets: 100n, stakes: 7 });
    pulse.mockResolvedValue({ days: [] });
    const { result } = renderHook(
      () => ({ worth: useWorth(ME), pulse: usePulse() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.worth.data).toBeTruthy());
    worth.mockResolvedValue({ assets: 110n, stakes: 8 });
    await act(() => refreshAfterTx(client, []));
    await waitFor(() =>
      expect(result.current.worth.data).toEqual({ assets: 110n, stakes: 8 }),
    );
    expect(pulse).toHaveBeenCalledOnce();
  });
});
