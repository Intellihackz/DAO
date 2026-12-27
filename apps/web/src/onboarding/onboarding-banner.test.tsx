import { MemoryRouter } from "react-router";

import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { OnboardingBanner } from "./onboarding-banner";

const visitor = vi.fn<() => { address?: string }>();
const mine = vi.fn<() => { data?: object }>();
vi.mock("@/lib/use-auth", () => ({ useAuth: () => visitor() }));
vi.mock("@/delegation/use-my-delegations", () => ({
  useMyDelegations: () => mine(),
}));

const said = () => {
  const { container, unmount } = render(
    <MemoryRouter>
      <OnboardingBanner />
    </MemoryRouter>,
  );
  const { textContent } = container;
  unmount();
  return textContent;
};

beforeEach(() => {
  visitor.mockReturnValue({});
  mine.mockReturnValue({});
});

describe("The banner to the onboarding", () => {
  it("is for a visitor, and for a wallet with no delegate", () => {
    expect(said()).toContain("Choose your delegates");
    visitor.mockReturnValue({ address: "0x1" });
    mine.mockReturnValue({ data: { kind: "found", delegations: [] } });
    expect(said()).toContain("Choose your delegates");
    mine.mockReturnValue({ data: { kind: "found", delegations: [{}] } });
    expect(said()).toBe("");
  });

  it("doesn’t flash for a wallet whose delegations aren’t read yet, as while it connects back", () => {
    visitor.mockReturnValue({ address: "0x1" });
    expect(said()).toBe("");
  });
});
