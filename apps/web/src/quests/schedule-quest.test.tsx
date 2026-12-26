import type { AtomWithTriples } from "@intuition-box/core/intuition/queries";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RenderedAt } from "@/lib/use-now";

import { ScheduleQuest } from "./schedule-quest";

const ID = `0x${"1c".repeat(32)}`;
const ADMIN = "0x868fE5943fc9F1f515b72601951eFA20B693Daf0";
const TODAY = new Date("2026-12-23T16:00:00Z");

const isAdmin = vi.fn<() => boolean>();
const quests = vi.fn<() => object>();
const scheduleQuest = vi.fn<(id: string, schedule: object) => Promise<void>>();
const refresh = vi.fn<() => Promise<void>>();
vi.mock("./use-is-admin", () => ({
  useIsAdmin: () => ({ isAdmin: isAdmin() }),
}));
vi.mock("./use-quests", () => ({ useQuests: () => quests() }));
vi.mock("./ontology", () => ({
  useQuestWrites: () => ({ scheduleQuest, lastHash: () => "0xhash" }),
  // only an admin's claims count: the reward's reader is given no others here
  adminMetaValue: (
    claims: { predicate: { label: string }; object: { label: string } }[],
    label: string,
  ) => claims.find((c) => c.predicate.label === label)?.object.label,
}));
vi.mock("@/lib/use-auth", () => ({ useAuth: () => ({ authenticated: true }) }));
vi.mock("@/intuition/indexer", () => ({ refreshAfterTx: () => refresh() }));
const costs = vi.fn<() => object | undefined>();
vi.mock("@/intuition/multivault", () => ({
  useProtocolConfig: () => ({ data: costs() }),
}));

const reward = (label: string) => ({
  creator_id: ADMIN,
  predicate: { label: "total cash prize" },
  object: { label },
});

const show = (claims: object[] = []) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RenderedAt value={TODAY.getTime()}>
        <ScheduleQuest
          quest={
            {
              term_id: ID,
              label: "Give actionable feedback",
              as_subject_triples: claims,
              // only the fields the form reads
            } as unknown as AtomWithTriples
          }
        />
      </RenderedAt>
    </QueryClientProvider>,
  );
const open = (claims?: object[]) => {
  const view = show(claims);
  fireEvent.click(screen.getByRole("button", { name: "Schedule this quest" }));
  return view;
};
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const publish = () =>
  screen.getByRole<HTMLButtonElement>("button", {
    name: "Publish the schedule",
  });

beforeEach(() => {
  // the clock alone is fake: the rest waits for real
  vi.useFakeTimers({ toFake: ["Date"], now: TODAY });
  vi.clearAllMocks();
  isAdmin.mockReturnValue(true);
  // as on testnet, in wei
  costs.mockReturnValue({
    atomCost: 10n ** 17n,
    tripleCost: 10n ** 17n,
    minDeposit: 10n ** 16n,
  });
  quests.mockReturnValue({
    quests: [
      {
        id: "0xlive",
        title: "Implement a feedback",
        stage: "live",
        startDate: "2026-12-21T00:00:00.000Z",
        endDate: "2026-12-27T23:59:59.999Z",
      },
      {
        id: ID,
        title: "This one",
        stage: "proposed",
        startDate: "",
        endDate: "",
      },
    ],
    isLoading: false,
    error: null,
  });
  scheduleQuest.mockResolvedValue();
  refresh.mockResolvedValue();
  return () => vi.useRealTimers();
});

describe("ScheduleQuest: an admin's decision on a proposal", () => {
  it("is for admins, and reads the other quests only once it is opened", () => {
    isAdmin.mockReturnValue(false);
    expect(show().container.textContent).toBe("");
    isAdmin.mockReturnValue(true);
    show();
    expect(quests).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Starts on")).toBeNull();
  });

  it("proposes the week after the last scheduled quest and the usual reward, and says how they read", () => {
    open();
    expect(field("Starts on").value).toBe("2026-12-28");
    expect(field("Ends on").value).toBe("2027-01-03");
    expect(field("Reward").value).toBe("250");
    expect(field("Currency").value).toBe("USDC");
    expect(
      screen.getByText(
        "Entries open on Mon, Dec 28, 2026 and close at the end of Sun, Jan 3, 2027, in UTC. The top three share 250 USDC.",
      ),
    ).toBeTruthy();
  });

  it("publishes the days and the reward as typed, then waits for the graph", async () => {
    let indexed = () => {};
    refresh.mockReturnValue(
      new Promise((resolve) => {
        indexed = resolve;
      }),
    );
    open();
    type("Starts on", "2027-01-04");
    // the last day follows, a week in all
    expect(field("Ends on").value).toBe("2027-01-10");
    type("Ends on", "2027-01-17");
    type("Reward", "1,500");
    type("Currency", " trust");
    fireEvent.click(publish());
    expect(
      await screen.findByRole("button", { name: "Waiting for the graph…" }),
    ).toBeTruthy();
    expect(scheduleQuest).toHaveBeenCalledExactlyOnceWith(ID, {
      start: "2027-01-04",
      end: "2027-01-17",
      reward: { amount: 1500, unit: "TRUST" },
    });
    // what is being published can't change under it
    expect(field("Starts on").disabled).toBe(true);
    indexed();
    await waitFor(() => expect(publish().disabled).toBe(false));
  });

  it.each([
    ["Starts on", "", "Pick the first day."],
    ["Starts on", "0202-12-28", "Pick the first day."],
    ["Ends on", "", "Pick the last day."],
    ["Ends on", "2026-12-20", "The last day can’t come before the first."],
    ["Reward", "", "Set a reward above 0."],
    ["Reward", "0", "Set a reward above 0."],
    ["Currency", "", "Say what the reward is paid in, such as USDC."],
  ])("refuses %s at “%s”, beside the field", (label, value, message) => {
    open();
    type(label, value);
    expect(publish().disabled).toBe(true);
    expect(screen.getByText(message)).toBeTruthy();
    expect(field(label).getAttribute("aria-invalid")).toBe("true");
    expect(
      document.getElementById(field(label).getAttribute("aria-describedby")!)
        ?.textContent,
    ).toBe(message);
  });

  it("refuses days that are over, and says when a quest opens at once", () => {
    open();
    type("Starts on", "2026-12-01");
    expect(screen.getByText("The last day has already passed.")).toBeTruthy();
    type("Starts on", "2026-12-23");
    expect(screen.getByText(/Entries open at once and close/)).toBeTruthy();
  });

  it("says when another quest runs on those days, and leaves the choice", () => {
    open();
    expect(screen.queryByText(/runs on some of these days/)).toBeNull();
    type("Starts on", "2026-12-27");
    expect(
      screen.getByText("“Implement a feedback” runs on some of these days."),
    ).toBeTruthy();
    expect(publish().disabled).toBe(false);
  });

  it("keeps a reward an admin has already set, since a second one wouldn’t count", async () => {
    open([reward("300 USDC")]);
    expect(screen.queryByLabelText("Reward")).toBeNull();
    expect(
      screen.getByText(/share 300 USDC, which an admin has already set\./),
    ).toBeTruthy();
    fireEvent.click(publish());
    await waitFor(() =>
      expect(scheduleQuest).toHaveBeenCalledExactlyOnceWith(ID, {
        start: "2026-12-28",
        end: "2027-01-03",
        reward: null,
      }),
    );
  });

  it("says what it costs before anything is signed", () => {
    const { unmount } = open();
    expect(screen.getByText(/^You pay/).textContent).toBe(
      "You pay up to 0.52 tTRUST in four wallet transactions at most, with 0.2 tTRUST to create the dates, 0.3 tTRUST for the claims and 0.02 tTRUST staked on the dates. A reward no quest has offered before adds 0.1 tTRUST.",
    );
    unmount();
    // one claim less, and no reward to create
    const { unmount: close } = open([reward("300 USDC")]);
    expect(screen.getByText(/^You pay/).textContent).toBe(
      "You pay up to 0.42 tTRUST in four wallet transactions at most, with 0.2 tTRUST to create the dates, 0.2 tTRUST for the claims and 0.02 tTRUST staked on the dates.",
    );
    close();
    costs.mockReturnValue(undefined);
    open();
    expect(
      screen.getByText(/up to four wallet transactions, with a small stake/),
    ).toBeTruthy();
  });

  it("says why it stopped, and reads the claims again, since some may have gone through", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    scheduleQuest.mockRejectedValue(new Error("User rejected the request."));
    open();
    fireEvent.click(publish());
    expect((await screen.findByRole("alert")).textContent).toBe(
      "You cancelled the transaction in your wallet.",
    );
    expect(refresh).toHaveBeenCalledOnce();
    expect(publish().disabled).toBe(false);
  });

  it("keeps what was typed while it is folded", () => {
    open();
    type("Reward", "400");
    const button = screen.getByRole("button", { name: "Schedule this quest" });
    fireEvent.click(button);
    expect(screen.queryByRole("button", { name: /Publish/ })).toBeNull();
    fireEvent.click(button);
    expect(field("Reward").value).toBe("400");
  });

  it("waits for the other quests, and says when they couldn’t be read", () => {
    quests.mockReturnValue({ quests: [], isLoading: true, error: null });
    const { unmount } = open();
    expect(screen.getByText("Finding the next free week…")).toBeTruthy();
    expect(publish().disabled).toBe(true);
    unmount();
    quests.mockReturnValue({
      quests: [],
      isLoading: false,
      error: new Error("down"),
    });
    open();
    expect(field("Starts on").value).toBe("2026-12-23");
    expect(screen.getByText(/The other quests couldn’t be read/)).toBeTruthy();
  });
});
