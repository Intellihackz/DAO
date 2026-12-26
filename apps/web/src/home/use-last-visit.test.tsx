import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Counts } from "./use-last-visit";

const ME = "0x00000000000000000000000000000000000000Aa";
const HOUR = 3_600_000;

const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);

/** One visit, on a page loaded anew: what it counted, and what it says changed. */
const visit = async (counts: Counts, wallet = ME) => {
  vi.resetModules();
  const { useLastVisit } = await import("./use-last-visit");
  const { result, rerender, unmount } = renderHook(
    (read: Counts) => useLastVisit(wallet, read),
    // the counts come in after the page
    { initialProps: {} },
  );
  rerender(counts);
  const seen = result.current;
  unmount();
  return seen;
};

describe("useLastVisit", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({
      now: new Date("2026-12-23T10:00:00Z"),
      toFake: ["Date"],
    });
  });
  afterEach(() => vi.useRealTimers());

  it("says nothing on a first visit, then what changed since", async () => {
    expect(await visit({ entries: 4, members: 6 })).toBeNull();
    pass(3 * 24 * HOUR);
    const seen = await visit({ entries: 7, members: 6 });
    expect(seen?.at).toEqual(new Date("2026-12-23T10:00:00Z"));
    expect(seen?.changeOf("entries")).toBe(3);
    expect(seen?.changeOf("members")).toBe(0);
  });

  it("still compares with the visit before while one goes from page to page", async () => {
    await visit({ entries: 4 });
    pass(24 * HOUR);
    await visit({ entries: 7 });
    pass(HOUR / 4);
    expect((await visit({ entries: 8 }))?.changeOf("entries")).toBe(4);
  });

  it("makes nothing of what it didn’t count, now or then", async () => {
    await visit({ entries: 4 });
    pass(24 * HOUR);
    const seen = await visit({ entries: undefined, values: 20 });
    expect(seen?.changeOf("entries")).toBe(0);
    expect(seen?.changeOf("values")).toBe(0);
  });

  it("keeps each wallet’s own", async () => {
    await visit({ entries: 4 });
    pass(24 * HOUR);
    expect(
      await visit({ entries: 7 }, "0x00000000000000000000000000000000000000bB"),
    ).toBeNull();
  });
});
