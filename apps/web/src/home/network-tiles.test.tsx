import type { ReactNode } from "react";

import type { CalendarEvent } from "@intuition-box/core/community/calendar";
import { INTUITION_NETWORKS } from "@intuition-box/core/intuition/network";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  EventsTile,
  PriceTile,
  ShippedTile,
  StakesTile,
} from "./network-tiles";

// west of Greenwich, where a day of the calendar isn't yet that day in UTC
process.env.TZ = "America/Los_Angeles";

const readPulse = vi.fn<(gql: unknown, now: Date) => Promise<object>>();
vi.mock("@intuition-box/core/intuition/pulse", () => ({
  readPulse: (gql: unknown, now: Date) => readPulse(gql, now),
}));
vi.mock("@intuition-box/core/intuition/stakes-of", async (original) => ({
  ...(await original<object>()),
  readLatestStakes: () => Promise.resolve([]),
}));
// TRUST has a price on mainnet alone
vi.mock("@intuition-box/core/intuition/network", async (original) => {
  const module = await original<{ INTUITION_NETWORKS: { mainnet: object } }>();
  return { ...module, INTUITION: module.INTUITION_NETWORKS.mainnet };
});

const pulse = (stakes: number, day = "2026-12-26") => ({
  accounts: 403_813,
  atoms: 178_917,
  claims: 82_945,
  staked: 16_900n * 10n ** 18n,
  active: 7,
  days: [
    { day: "2026-12-25", stakes: 3 },
    { day, stakes },
  ],
  prices: [
    { at: "2026-10-01T00:00:00Z", usd: 0.05 },
    { at: "2026-12-26T00:00:00Z", usd: 0.06 },
  ],
});

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const show = (tile: ReactNode) => render(tile, { wrapper }).container;

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } });
  readPulse.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("The figures of the network", () => {
  it("is on mainnet here", () => {
    expect(INTUITION_NETWORKS.mainnet.key).toBe("mainnet");
  });

  it("says that the price couldn’t be read, instead of reading for ever", async () => {
    readPulse.mockRejectedValue(new Error("429"));
    const tile = show(<PriceTile />);
    await waitFor(() =>
      expect(tile.textContent).toContain("The price couldn’t be read."),
    );
  });

  it("keeps what it read when reading it again fails", async () => {
    readPulse.mockResolvedValueOnce(pulse(41));
    const tile = show(<StakesTile />);
    await waitFor(() => expect(tile.textContent).toContain("41so far today"));
    readPulse.mockRejectedValue(new Error("429"));
    await act(async () => {
      await client.refetchQueries();
      // the page is told a moment after
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(readPulse).toHaveBeenCalledTimes(3);
    expect(tile.textContent).toContain("41so far today");
    expect(tile.textContent).not.toContain("couldn’t be read");
  });

  it("reads the day anew at midnight, on a page left open", async () => {
    vi.useFakeTimers({
      now: new Date("2026-12-26T23:59:30Z"),
      shouldAdvanceTime: true,
    });
    readPulse.mockResolvedValueOnce(pulse(41));
    const tile = show(<StakesTile />);
    await waitFor(() => expect(tile.textContent).toContain("41so far today"));
    readPulse.mockResolvedValueOnce(pulse(2, "2026-12-27"));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    await waitFor(() => expect(tile.textContent).toContain("2so far today"));
  });

  it("calls a day of 24 hours what it is", async () => {
    readPulse.mockResolvedValue(pulse(41));
    const tile = show(<StakesTile />);
    await waitFor(() =>
      expect(tile.textContent).toContain("Active in 24 hours7"),
    );
  });
});

describe("Coming up", () => {
  beforeEach(
    () =>
      void vi.useFakeTimers({
        now: new Date("2026-12-26T18:30:00Z"),
        shouldAdvanceTime: true,
      }),
  );
  const event = (over: Partial<CalendarEvent> = {}): CalendarEvent => ({
    id: "a",
    title: "Community call",
    start: "2026-12-26T19:00:00.000Z",
    end: "2026-12-26T20:00:00.000Z",
    isAllDay: false,
    ...over,
  });
  const open = async (...events: CalendarEvent[]) => {
    const community = Promise.resolve({
      events,
      articles: null,
      shipped: null,
      crowd: null,
    });
    const tile = show(<EventsTile community={community} />);
    await act(async () => {
      await community;
    });
    return tile;
  };

  it("says when a call starts, that it is on, and nothing once it is over", async () => {
    const tile = await open(event());
    expect(tile.textContent).toContain("Dec26Community calltoday, 11:00 AM");
    await act(() => vi.advanceTimersByTimeAsync(45 * 60_000));
    expect(tile.textContent).toContain("on now, since 11:00 AM");
    await act(() => vi.advanceTimersByTimeAsync(60 * 60_000));
    expect(tile.textContent).toContain("Nothing is planned yet.");
  });

  it("has a whole day on the same day for everyone", async () => {
    const days = { start: "2026-12-28T00:00:00.000Z", isAllDay: true };
    const tile = await open(
      event({ ...days, end: "2026-12-29T00:00:00.000Z", title: "Hackathon" }),
      // over in UTC, and not for whoever looks from here
      event({
        id: "b",
        start: "2026-12-25T00:00:00.000Z",
        end: "2026-12-26T00:00:00.000Z",
        title: "Holiday",
        isAllDay: true,
      }),
    );
    expect(tile.textContent).toContain("Dec28Hackathonin 2 days");
    expect(tile.textContent).not.toContain("Holiday");
    expect(tile.querySelector("time")?.dateTime).toBe("2026-12-28");
  });
});

describe("Just shipped", () => {
  it("says so when nothing was", async () => {
    const community = Promise.resolve({
      events: null,
      articles: null,
      shipped: [],
      crowd: null,
    });
    const tile = show(<ShippedTile community={community} />);
    await act(async () => {
      await community;
    });
    expect(tile.textContent).toContain("Nothing yet.");
  });
});
