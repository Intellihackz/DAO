// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { inTime } from "./in-time.server";

/** An answer that takes a while. */
const after = <T>(seconds: number, answer: T) =>
  new Promise<T>((resolve) => setTimeout(resolve, seconds * 1000, answer));

describe("inTime", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("gives what comes in while the page is still being sent", async () => {
    const read = inTime(after(4, "the treasury"));
    await vi.advanceTimersByTimeAsync(4_000);
    await expect(read).resolves.toBe("the treasury");
  });

  it("gives nothing before React Router gives up on the page, at 5 seconds", async () => {
    const read = inTime(after(9, "the treasury"));
    await vi.advanceTimersByTimeAsync(4_900);
    await expect(read).resolves.toBeNull();
  });

  it("gives nothing of a read that fails, soon or late", async () => {
    await expect(inTime(Promise.reject(new Error("503")))).resolves.toBeNull();
    const late = inTime(
      after(9, null).then(() => Promise.reject(new Error("503"))),
    );
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(late).resolves.toBeNull();
  });

  it("leaves no timer behind", async () => {
    await inTime(Promise.resolve(1));
    expect(vi.getTimerCount()).toBe(0);
  });
});
