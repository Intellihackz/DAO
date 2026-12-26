import { createRoutesStub, Link, Outlet } from "react-router";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { skipQueryChanges } from "@/lib/skip-query-changes";

import { LoadingBar } from "./loading-bar";

/** Lets the page that was asked for come. */
let arrive: () => void;
const slowPage = () =>
  new Promise<null>((resolve) => {
    arrive = () => resolve(null);
  });

const Site = createRoutesStub([
  {
    path: "/",
    Component: () => (
      <>
        <LoadingBar />
        <Link to="/treasury">Treasury</Link>
        <Link to="/budget">Budget</Link>
        <Link to="?q=words">Search</Link>
        <Outlet />
      </>
    ),
    children: [
      {
        path: "treasury",
        loader: slowPage,
        shouldRevalidate: skipQueryChanges,
        Component: () => <p>Two Safes</p>,
      },
      { path: "budget", loader: slowPage, Component: () => <p>The split</p> },
    ],
  },
]);

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const go = async (page: string) => {
  fireEvent.click(screen.getByRole("link", { name: page }));
  await pass(0);
};
const come = async () => {
  arrive();
  await pass(0);
};
/** How much of it is filled; null while it doesn't show. */
const filled = () => {
  const bar = screen.queryByRole("progressbar", { hidden: true });
  return bar && Number(bar.getAttribute("aria-valuenow"));
};
const said = () => screen.getByRole("status").textContent;

beforeEach(async () => {
  vi.useFakeTimers();
  render(<Site />);
  await pass(0);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("The loading bar", () => {
  it("never shows for a page that comes at once, or for new words in the address", async () => {
    await go("Treasury");
    await pass(180);
    await come();
    expect(screen.getByText("Two Safes")).toBeTruthy();
    await go("Search");
    for (let i = 0; i < 10; i++) {
      expect(filled()).toBeNull();
      await pass(100);
    }
  });

  it("shows after a moment, slows down, and never says it is there before it is", async () => {
    await go("Treasury");
    await pass(210);
    const seen = [filled()];
    for (const wait of [1_000, 1_000, 1_000, 60_000]) {
      await pass(wait);
      seen.push(filled());
    }
    const [first, one, two, three, late] = seen.map(Number);
    expect(first).toBeGreaterThan(0);
    expect(one - first).toBeGreaterThan(two - one);
    expect(two - one).toBeGreaterThan(three - two);
    expect(late).toBeGreaterThan(three);
    expect(late).toBeLessThanOrEqual(90);
  });

  it("fills once the page is there, then leaves", async () => {
    await go("Treasury");
    await pass(1_000);
    await come();
    expect(filled()).toBe(100);
    await pass(1_000);
    expect(filled()).toBeNull();
  });

  it("starts over for the page asked for while it leaves", async () => {
    await go("Treasury");
    await pass(3_000);
    await come();
    await go("Budget");
    expect(filled()).toBeNull();
    await pass(210);
    expect(filled()).toBeLessThan(10);
  });

  it("is told to who can't see it, until the page is there", async () => {
    expect(said()).toBe("");
    await go("Treasury");
    await pass(210);
    expect(said()).toBe("Loading the page…");
    await come();
    expect(said()).toBe("");
  });

  it("stands still, full, for who prefers less motion", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (media) =>
        ({
          matches: media.includes("reduced-motion"),
          addEventListener: () => {},
          removeEventListener: () => {},
          // only what the hook reads
        }) as unknown as MediaQueryList,
    );
    await go("Treasury");
    await pass(210);
    expect(filled()).toBe(100);
    await pass(2_000);
    expect(filled()).toBe(100);
  });
});
