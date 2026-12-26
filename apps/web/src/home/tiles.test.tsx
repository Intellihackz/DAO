import { MemoryRouter } from "react-router";

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WeekTile } from "./dao-tiles";
import { VoiceTile } from "./you-tiles";

const given = vi.fn<() => object | undefined>();
const carried = vi.fn<() => object | undefined>();
vi.mock("@/delegation/use-my-delegations", () => ({
  useMyDelegations: () => ({ data: given() }),
}));
vi.mock("@/delegation/use-carried-voices", () => ({
  useCarriedVoices: () => ({ data: carried() }),
}));

beforeEach(() => {
  given.mockReturnValue(undefined);
  carried.mockReturnValue(undefined);
});

describe("Your voice", () => {
  const open = () =>
    render(
      <MemoryRouter>
        <VoiceTile />
      </MemoryRouter>,
    ).container;

  it("says who votes when one doesn’t, and whom one votes for", () => {
    given.mockReturnValue({
      kind: "found",
      delegations: [{}, {}],
      totalPerQuest: 5n * 10n ** 18n,
    });
    carried.mockReturnValue({ kind: "found", voices: [{}] });
    const { textContent } = open();
    expect(textContent).toContain(
      "2delegates vote for you when you don’t, up to 5 tTRUST a quest",
    );
    expect(textContent).toContain("1voice you carry");
  });

  it("is there for a voice one carries, with no delegate of one’s own", () => {
    carried.mockReturnValue({ kind: "found", voices: [{}, {}] });
    const { textContent } = open();
    expect(textContent).toContain("nobody votes for you when you don’t");
    expect(textContent).toContain("2voices you carry");
  });

  it("leaves its place where there is neither", () => {
    given.mockReturnValue({ kind: "predicate-missing" });
    expect(open().textContent).toBe("");
  });
});

describe("This week’s quest", () => {
  const nothing = { voted: 0, members: 6, isLoading: false };
  it("tells no quest from quests that couldn’t be read", () => {
    const { rerender } = render(
      <MemoryRouter>
        <WeekTile {...nothing} hasError={false} />
      </MemoryRouter>,
    );
    expect(screen.getByText("No quest is under way.")).toBeTruthy();
    rerender(
      <MemoryRouter>
        <WeekTile {...nothing} hasError />
      </MemoryRouter>,
    );
    expect(screen.getByText("The quests couldn’t be read.")).toBeTruthy();
  });
});
