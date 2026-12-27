import { MemoryRouter } from "react-router";

import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LatestTile } from "./dao-tiles";

const ZET = "0x00000000000000000000000000000000000000bB";
vi.mock("@/activity/use-activity-lines", () => ({
  useActivityLines: () => ({
    lines: [
      {
        id: "e1",
        kind: "event",
        event: {
          id: "e1",
          kind: "voted",
          side: "for",
          claimId: "0xac",
          item: { kind: "value", id: "0xa", label: "Openness", address: null },
          at: new Date("2026-12-26T17:55:00Z"),
          txHash: "0x1",
          account: { id: ZET, label: "zet.trust", image: null },
          delegated: false,
          quest: null,
          amount: 10n ** 18n,
        },
      },
    ],
    isLoading: false,
    isOffline: false,
    isMember: () => false,
    nameOf: (address: string) => address,
    isFresh: () => false,
  }),
}));

beforeEach(
  () => void vi.useFakeTimers({ now: new Date("2026-12-26T18:00:00Z") }),
);
afterEach(() => void vi.useRealTimers());

describe("Latest", () => {
  it("isn’t read out again each time a minute passes", () => {
    const { container } = render(
      <MemoryRouter>
        <LatestTile />
      </MemoryRouter>,
    );
    const said = () =>
      [...container.querySelectorAll("[aria-live], [role=status]")].map(
        (part) => part.textContent,
      );
    expect(container.textContent).toContain("5 min. ago");
    const before = said();
    act(() => {
      vi.advanceTimersByTime(2 * 60_000);
    });
    expect(container.textContent).toContain("7 min. ago");
    expect(said()).toEqual(before);
  });
});
