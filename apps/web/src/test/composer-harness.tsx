import type { ReactElement } from "react";

import { render } from "@testing-library/react";
import { vi } from "vitest";

import {
  ComposerContext,
  type ComposerContextValue,
  type Published,
} from "@/components/composer-context";
import { clearDraft } from "@/components/composer-draft";

/**
 * Renders a content type's form as the composer does, with a connected wallet
 * that signs at once, and forgets the draft's fields it published. `published`
 * is told what each publish made, for the notice that would follow it.
 */
export function renderInComposer(form: ReactElement) {
  const published = vi.fn<(made: Published) => void>();
  const publish: ComposerContextValue["publish"] = (make, fields) =>
    void make().then((made) => {
      clearDraft(fields);
      published(made);
    });
  render(
    <ComposerContext
      value={{
        state: { kind: "idle" },
        authenticated: true,
        createAnother: false,
        setCreateAnother: () => {},
        publish,
      }}
    >
      {form}
    </ComposerContext>,
  );
  return { published };
}
