import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearDraft,
  DRAFT_KEY,
  updateDraft,
} from "@/components/composer-draft";
import { renderInComposer } from "@/test/composer-harness";

import { ProposeClaimForm } from "./propose-claim-form";

const propose = vi.fn<
  (
    item: { name: string; description: string },
    stake: bigint,
  ) => Promise<{
    itemId: string;
    tripleId: string;
    created: boolean;
    hash: string;
  }>
>();

vi.mock("./dao-claims", () => ({
  useProposeClaim: () => propose,
}));
vi.mock("@/intuition/multivault", () => ({
  useProtocolConfig: () => ({
    data: {
      minDeposit: 10n ** 15n,
      atomCost: 10n ** 16n,
      tripleCost: 2n * 10n ** 16n,
    },
  }),
}));

const fill = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const button = () => screen.getByRole("button", { name: "Propose and stake" });

beforeEach(() => {
  clearDraft([
    "title",
    "description",
    "stake",
    "valueName",
    "valueDescription",
    "valueStake",
    "lineName",
    "lineDescription",
    "lineStake",
  ]);
  propose.mockReset();
  propose.mockResolvedValue({
    itemId: "0xa",
    tripleId: "0x1",
    created: true,
    hash: "0xh",
  });
});

describe("Proposing a value", () => {
  it("says what it publishes and what it costs before anything is signed", () => {
    renderInComposer(<ProposeClaimForm kind="value" />);
    expect(screen.getByText("is value of")).toBeTruthy();
    // the atom, the claim and the default stake of 0.01
    expect(screen.getByText(/0\.04/)).toBeTruthy();
    expect(screen.getByText(/in up to two wallet transactions/)).toBeTruthy();
  });

  it("publishes the name and the description, trimmed by the hook, with the stake", async () => {
    const { published } = renderInComposer(<ProposeClaimForm kind="value" />);
    fill("Value", "Open by default");
    fill("What it means", "We publish what we decide.");
    fireEvent.click(button());
    await waitFor(() => expect(published).toHaveBeenCalledTimes(1));
    expect(propose).toHaveBeenCalledWith(
      { name: "Open by default", description: "We publish what we decide." },
      10n ** 16n,
    );
    expect(published.mock.calls[0][0]).toMatchObject({
      title: "Value proposed",
      href: "/values/0xa",
    });
  });

  it("can't be sent without a name and a description, and says so once they were left", () => {
    renderInComposer(<ProposeClaimForm kind="value" />);
    expect(button().hasAttribute("disabled")).toBe(true);
    expect(screen.queryByText("Give it a name.")).toBeNull();
    fireEvent.blur(screen.getByLabelText("Value"));
    fireEvent.blur(screen.getByLabelText("What it means"));
    expect(screen.getByText("Give it a name.")).toBeTruthy();
    expect(
      screen.getByText("Say what it means in a sentence or two."),
    ).toBeTruthy();
  });

  it("refuses a stake under the protocol’s minimum", () => {
    renderInComposer(<ProposeClaimForm kind="value" />);
    fill("Value", "Open by default");
    fill("What it means", "We publish what we decide.");
    fill(/Your FOR stake/, "0.0001");
    expect(button().hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(/At least 0\.001/)).toBeTruthy();
  });

  it("says a stake was added when the same value was already proposed", async () => {
    propose.mockResolvedValue({
      itemId: "0xa",
      tripleId: "0x1",
      created: false,
      hash: "0xh",
    });
    const { published } = renderInComposer(<ProposeClaimForm kind="value" />);
    fill("Value", "Open by default");
    fill("What it means", "We publish what we decide.");
    fireEvent.click(button());
    await waitFor(() => expect(published).toHaveBeenCalledTimes(1));
    expect(published.mock.calls[0][0].title).toBe("Stake added");
  });
});

describe("The draft of a value or a budget line", () => {
  /** A quest proposal and a nomination, typed and not published. */
  const typed = {
    title: "Give actionable feedback",
    description: "Test the website with someone new to it.",
    stake: "25",
  };
  const stored = (): object =>
    JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "{}");
  const valueOf = (label: string | RegExp) =>
    screen.getByLabelText<HTMLInputElement>(label).value;

  it.each([
    ["value", "Value"],
    ["budgetLine", "Budget line"],
  ] as const)(
    "opens a %s empty, at the usual stake, whatever was typed for a quest or a nomination",
    (kind, label) => {
      updateDraft(typed);
      renderInComposer(<ProposeClaimForm kind={kind} />);
      expect(valueOf(label)).toBe("");
      expect(valueOf("What it means")).toBe("");
      expect(valueOf(/Your FOR stake/)).toBe("0.01");
    },
  );

  it("leaves the quest and the nomination as they were once published, and keeps its stake for the next one", async () => {
    updateDraft(typed);
    const { published } = renderInComposer(<ProposeClaimForm kind="value" />);
    fill("Value", "Open by default");
    fill("What it means", "We publish what we decide.");
    fill(/Your FOR stake/, "0.5");
    fireEvent.click(button());
    await waitFor(() => expect(published).toHaveBeenCalledTimes(1));
    expect(propose.mock.calls[0][1]).toBe(5n * 10n ** 17n);
    expect(stored()).toEqual({ ...typed, valueStake: "0.5" });
  });
});

describe("Proposing a budget line", () => {
  it("publishes it under its own predicate", () => {
    renderInComposer(<ProposeClaimForm kind="budgetLine" />);
    expect(screen.getByText("is budget line of")).toBeTruthy();
    expect(screen.getByLabelText("Budget line")).toBeTruthy();
  });
});
