import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { marksKey, useInboxMarks } from "./inbox-marks";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-25T12:00:00Z");
const line = (id: string, daysAgo: number) => ({
  id,
  at: new Date(NOW - daysAgo * DAY),
});

// each test has a wallet of its own, since the page remembers what it read
let count = 0;
let wallet: string;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  count += 1;
  wallet = `0x${count.toString(16).padStart(40, "0")}`;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const marks = (of: string | undefined = wallet) =>
  renderHook((who: string | undefined) => useInboxMarks(who), {
    initialProps: of,
  });

describe("useInboxMarks", () => {
  it("takes the last week for new on a first visit, and nothing older, even later", () => {
    const { result, unmount } = marks();
    expect(result.current.isUnread(line("a", 6))).toBe(true);
    expect(result.current.isUnread(line("a", 8))).toBe(false);
    unmount();
    vi.setSystemTime(NOW + 5 * DAY);
    // not read since: still new
    expect(marks().result.current.isUnread(line("a", 6))).toBe(true);
  });

  it("keeps a line read until something new happens to it", () => {
    const { result } = marks();
    act(() => result.current.markRead([line("a", 2)]));
    expect(result.current.isUnread(line("a", 2))).toBe(false);
    expect(result.current.isUnread(line("a", 1))).toBe(true);
    expect(result.current.isUnread(line("b", 2))).toBe(true);
  });

  it("knows each wallet's own, and nothing without one", () => {
    const { result, rerender } = marks();
    act(() => result.current.markRead([line("a", 2)]));
    rerender(`${wallet.slice(0, -2)}ff`);
    expect(result.current.isUnread(line("a", 2))).toBe(true);
    rerender(wallet.toUpperCase().replace("0X", "0x"));
    expect(result.current.isUnread(line("a", 2))).toBe(false);
    const nobody = renderHook(() => useInboxMarks(undefined));
    expect(nobody.result.current.isUnread(line("a", 0))).toBe(false);
  });

  it("follows what is read in another tab", () => {
    const { result } = marks();
    const key = marksKey(wallet);
    const read = { a: NOW - 2 * DAY };
    localStorage.setItem(key, JSON.stringify({ since: NOW - 7 * DAY, read }));
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key }));
    });
    expect(result.current.isUnread(line("a", 2))).toBe(false);
  });

  it("forgets the marks of the lines that left the inbox", () => {
    const { result } = marks();
    act(() => result.current.markRead([line("old", 31), line("a", 2)]));
    act(() => result.current.markRead([line("b", 1)]));
    const stored = JSON.parse(localStorage.getItem(marksKey(wallet)) ?? "{}");
    expect(Object.keys(stored.read)).toEqual(["a", "b"]);
  });

  it("still knows what was read where the browser refuses storage", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    const { result } = marks();
    act(() => result.current.markRead([line("a", 2)]));
    expect(result.current.isUnread(line("a", 2))).toBe(false);
    expect(result.current.isUnread(line("b", 2))).toBe(true);
  });
});
