import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  ComposerContext,
  type ComposerContextValue,
  type Published,
} from "./composer-context";
import { ComposerForm } from "./composer-form";

const MADE: Published = {
  title: "Quest proposed",
  description: "Give actionable feedback",
  href: "/quests/0x1",
  action: "Open the quest",
  hashes: [],
};

function renderForm(context: Partial<ComposerContextValue> = {}, valid = true) {
  const composer: ComposerContextValue = {
    state: { kind: "idle" },
    authenticated: true,
    createAnother: false,
    setCreateAnother: vi.fn<ComposerContextValue["setCreateAnother"]>(),
    publish: vi.fn<ComposerContextValue["publish"]>(),
    ...context,
  };
  const publish = vi.fn<() => Promise<Published>>(async () => MADE);
  render(
    <ComposerContext value={composer}>
      <ComposerForm
        valid={valid}
        claim={{
          subject: "Give actionable feedback",
          predicate: "best of",
          object: "Intuition.box Quest",
        }}
        plan="Published in up to two wallet transactions."
        submitLabel="Publish the proposal"
        fields={["title"]}
        publish={publish}
      >
        <input aria-label="Quest title" />
      </ComposerForm>
    </ComposerContext>,
  );
  return { composer, publish };
}

describe("ComposerForm", () => {
  it("publishes with ⌘↵ from a field", () => {
    const { composer, publish } = renderForm();
    fireEvent.keyDown(screen.getByLabelText("Quest title"), {
      key: "Enter",
      metaKey: true,
    });
    expect(composer.publish).toHaveBeenCalledWith(publish, ["title"]);
  });

  it("publishes with Ctrl Enter, and not with Enter alone", () => {
    const { composer } = renderForm();
    const field = screen.getByLabelText("Quest title");
    // false: the browser's own submit on Enter is stopped
    expect(fireEvent.keyDown(field, { key: "Enter" })).toBe(false);
    expect(composer.publish).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: "Enter", ctrlKey: true });
    expect(composer.publish).toHaveBeenCalledOnce();
  });

  it("says what publishing makes and how, before anything is signed", () => {
    renderForm();
    expect(screen.getByText("Give actionable feedback")).toBeTruthy();
    expect(
      screen.getByText("Published in up to two wallet transactions."),
    ).toBeTruthy();
  });

  it("leaves fields that aren't ready", () => {
    const { composer } = renderForm({}, false);
    expect(
      screen
        .getByRole("button", { name: "Publish the proposal" })
        .hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.keyDown(screen.getByLabelText("Quest title"), {
      key: "Enter",
      metaKey: true,
    });
    expect(composer.publish).not.toHaveBeenCalled();
  });

  it("connects a wallet first, whatever the fields hold", () => {
    const { composer } = renderForm({ authenticated: false }, false);
    fireEvent.click(
      screen.getByRole("button", { name: "Connect wallet to continue" }),
    );
    expect(composer.publish).toHaveBeenCalledOnce();
  });

  it("publishes once while the wallet signs", () => {
    const { composer } = renderForm({ state: { kind: "busy" } });
    fireEvent.keyDown(screen.getByLabelText("Quest title"), {
      key: "Enter",
      metaKey: true,
    });
    expect(composer.publish).not.toHaveBeenCalled();
  });

  it("says how the last publish failed", () => {
    renderForm({
      state: {
        kind: "error",
        message: "You cancelled the transaction in your wallet.",
      },
    });
    expect(screen.getByRole("alert").textContent).toBe(
      "You cancelled the transaction in your wallet.",
    );
  });

  it("stays open for the next one when asked", () => {
    const { composer } = renderForm();
    fireEvent.click(screen.getByRole("switch", { name: "Create another" }));
    expect(composer.setCreateAnother).toHaveBeenCalled();
    expect(vi.mocked(composer.setCreateAnother).mock.calls[0][0]).toBe(true);
  });
});
