import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { wrapper } from "@/test/delegation-harness";

import { useItemClaims } from "./use-item-claims";

const request = vi.fn<() => Promise<object>>();
vi.mock("@/delegation/use-delegation-env", () => ({
  indexerRequest: () => request(),
}));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("Every claim members decide something on", () => {
  it("is asked again by itself when it couldn't be read, and the feed isn't told to start over", async () => {
    request.mockRejectedValue(new Error("Failed to fetch"));
    const { result } = renderHook(() => useItemClaims(true), {
      wrapper: wrapper(),
    });
    await pass(10);
    const failed = {
      settled: false,
      claims: [],
      error: expect.any(Error),
    };
    expect(result.current).toEqual(failed);
    let answer: (value: object) => void = () => {};
    request.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await pass(20_000);
    expect(request).toHaveBeenCalledTimes(2);
    expect(result.current).toEqual(failed);
    answer({ triples: [] });
    await pass(10);
    expect(result.current).toEqual({ settled: true, claims: [], error: null });
  });
});
