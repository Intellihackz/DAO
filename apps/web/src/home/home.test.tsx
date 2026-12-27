import { createRoutesStub } from "react-router";

import { act, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { daoClaim } from "@/test/dao-claims";

import { Home } from "./home";

const quests = vi.fn<() => { quests: object[]; isLoading: boolean }>();
const values =
  vi.fn<() => { data?: { triples: object[] }; isLoading: boolean }>();

vi.mock("@/quests/use-quests", () => ({ useQuests: () => quests() }));
vi.mock("@/quests/standings", () => ({
  useQuestMembers: () => ({ members: ["0x1", "0x2", "0x3"], isLoading: false }),
}));
vi.mock("@/dao/dao-claims", () => ({
  useDaoClaims: (kind: string) =>
    kind === "value"
      ? values()
      : { data: { triples: [{ term_id: "0xl" }] }, isLoading: false },
}));
vi.mock("@/onboarding/onboarding-banner", () => ({
  OnboardingBanner: () => null,
}));

const renderHome = async (totalUsd: number | null = 24_318) => {
  const treasury = Promise.resolve(
    totalUsd === null ? null : { totalUsd, flows: [] },
  );
  const Stub = createRoutesStub([
    { path: "/", Component: () => <Home treasury={treasury} /> },
  ]);
  // the treasury comes in after the page
  await act(async () => {
    render(<Stub />);
    await treasury;
  });
};

/** The card of one area, by the page it opens. */
const area = (name: string) =>
  screen.getByRole("link", { name: new RegExp(`Open ${name}`) });

beforeEach(() => {
  quests.mockReturnValue({
    quests: [
      { id: "q1", title: "Give feedback", stage: "ended" },
      { id: "q2", title: "Map the graph", stage: "upcoming" },
      { id: "q3", title: "A proposal", stage: "proposed" },
    ],
    isLoading: false,
  });
  values.mockReturnValue({
    data: {
      triples: [
        daoClaim({ id: "0x1", name: "Ship in the open", for: 2n }),
        daoClaim({ id: "0x2", name: "Open by default", for: 9n }),
      ],
    },
    isLoading: false,
  });
});

describe("The DAO’s home", () => {
  it("names the DAO and each area members decide, with a link to its page", async () => {
    await renderHome();
    expect(
      screen.getByRole("heading", { level: 1, name: "Intuition Box DAO" }),
    ).toBeTruthy();
    expect(area("quests").getAttribute("href")).toBe("/quests");
    expect(area("values").getAttribute("href")).toBe("/values");
    expect(area("members").getAttribute("href")).toBe("/members");
    expect(area("budget").getAttribute("href")).toBe("/budget");
    expect(area("treasury").getAttribute("href")).toBe("/treasury");
  });

  it("counts the scheduled quests apart from the proposals", async () => {
    await renderHome();
    expect(within(area("quests")).getByText("2")).toBeTruthy();
    expect(within(area("quests")).getByText(/1 proposal is open/)).toBeTruthy();
  });

  it("puts the live quest forward when there is one", async () => {
    quests.mockReturnValue({
      quests: [{ id: "q1", title: "Give feedback", stage: "live" }],
      isLoading: false,
    });
    await renderHome();
    expect(within(area("quests")).getByText("Live now")).toBeTruthy();
    expect(within(area("quests")).getByText("Give feedback")).toBeTruthy();
  });

  it("names the most backed value", async () => {
    await renderHome();
    expect(within(area("values")).getByText("2")).toBeTruthy();
    expect(
      within(area("values")).getByText("proposed, “Open by default” leads"),
    ).toBeTruthy();
  });

  it("shows the members, the budget and what the Safes hold", async () => {
    await renderHome();
    expect(within(area("members")).getByText("3")).toBeTruthy();
    expect(within(area("budget")).getByText("$10,000")).toBeTruthy();
    expect(
      within(area("budget")).getByText("a month, 1 line proposed by members"),
    ).toBeTruthy();
    expect(within(area("treasury")).getByText("$24,318")).toBeTruthy();
  });

  it("says the treasury could not be read, without a made-up figure", async () => {
    await renderHome(null);
    expect(
      within(area("treasury")).getByText("could not be read just now"),
    ).toBeTruthy();
    expect(within(area("treasury")).queryByText(/\$0/)).toBeNull();
  });
});
