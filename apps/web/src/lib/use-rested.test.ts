import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRested } from "./use-rested";

const render = (first: string) =>
  renderHook(({ value }) => useRested(value, 150), {
    initialProps: { value: first },
  });
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("useRested", () => {
  it("takes a change after a pause at once", () => {
    const { result, rerender } = render("a");
    wait(200);
    rerender({ value: "b" });
    expect(result.current).toBe("b");
  });

  it("waits for the last of the changes that follow each other quickly", () => {
    const { result, rerender } = render("a");
    wait(200);
    rerender({ value: "b" });
    wait(50);
    // a key held down
    for (const value of ["c", "d", "e"]) {
      rerender({ value });
      wait(50);
      expect(result.current).toBe("b");
    }
    wait(100);
    expect(result.current).toBe("e");
  });
});
