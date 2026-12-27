import type { ReactNode } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { refreshAfterTx } from "@/intuition/indexer";

import { usePulse, useWorth } from "./use-network";

const ME = "0x00000000000000000000000000000000000000Aa";
const worth = vi.fn<() => Promise<object>>();
vi.mock("@intuition-box/core/intuition/worth", () => ({
  readWorth: () => worth(),
}));
const pulse = vi.fn<() => Promise<object>>();
vi.mock("@intuition-box/core/intuition/pulse", () => ({
  readPulse: () => pulse(),
}));

describe("What the home reads of the network", () => {
  it("reads what one’s stakes are worth again after a stake, and not the whole network", async () => {
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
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
