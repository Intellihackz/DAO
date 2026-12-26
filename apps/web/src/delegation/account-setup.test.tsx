import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AccountSetup } from "./account-setup";

vi.mock("@/lib/use-auth", () => ({
  useAuth: () => ({ authenticated: true, login: () => {} }),
}));

type Props = Parameters<typeof AccountSetup>[0];

// a browser with one step left, its key's
const hook = (status: object = {}) =>
  ({
    status: {
      kind: "read",
      setup: {
        ready: false,
        blocked: null,
        popups: 2,
        state: { budget: 1n },
        steps: [{ id: "create-key", by: "key" }],
      },
      ...status,
    },
    run: vi.fn<() => Promise<void>>(async () => {}),
  }) as unknown as Props["hook"]; // the fields the panel reads

const security = (read: object) =>
  ({
    data: undefined,
    isLoading: false,
    error: null,
    ...read,
  }) as unknown as Props["security"]; // the fields the panel reads

const NEW = security({ data: { recovery: { kind: "not-set-up" }, keys: [] } });
const setUp = () => screen.queryByRole("button", { name: "Set up" });

describe("AccountSetup", () => {
  it("offers the steps left to a wallet not set up", () => {
    render(<AccountSetup hook={hook()} security={NEW} />);
    expect(setUp()).toBeTruthy();
  });

  it("leaves a browser that only lacks its key to that browser’s card", () => {
    const { container } = render(
      <AccountSetup
        hook={hook()}
        security={security({ data: { recovery: { kind: "no-key" } } })}
      />,
    );
    expect(container.textContent).toBe("");
  });

  it("offers no setup when the delegation account couldn’t be read", () => {
    render(
      <AccountSetup
        hook={hook()}
        security={security({
          error: new Error("HTTP request failed.\n\nURL: https://rpc.example"),
        })}
      />,
    );
    expect(setUp()).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe(
      "Your delegation account couldn’t be read: HTTP request failed. Refresh the page to retry.",
    );
  });

  it("says why the voting account couldn’t be read", () => {
    render(
      <AccountSetup
        hook={hook({ kind: "failed", message: "HTTP request failed." })}
        security={NEW}
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Your voting account couldn’t be read: HTTP request failed. Refresh the page to retry.",
    );
  });
});
