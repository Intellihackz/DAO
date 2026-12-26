import { createContext, useContext } from "react";

import type { Hex } from "viem";

import type { DraftField } from "./composer-draft";
import type { TxState } from "./use-tx-action";

/** What a publish made, for the notice that follows it. */
export interface Published {
  /** The notice's title, "Quest proposed". */
  title: string;
  /** What was made, such as the quest's title. */
  description: string;
  /** Where the new item is shown. */
  href: string;
  /** The words of the link there, "Open the quest". */
  action: string;
  /** The transactions the graph indexes before it shows the item. */
  hashes: Array<Hex | undefined>;
}

/** What the composer gives the form of the content type it shows. */
export interface ComposerContextValue {
  /** The publish in flight, or how the last one failed. The composer keeps it while closed. */
  state: TxState;
  authenticated: boolean;
  /** Whether the composer stays open after publishing, for the next one. */
  createAnother: boolean;
  setCreateAnother: (next: boolean) => void;
  /**
   * Runs `make`, which signs and sends every transaction, then forgets the
   * draft's `fields` and says what was made.
   */
  publish: (
    make: () => Promise<Published>,
    fields: readonly DraftField[],
  ) => void;
}

export const ComposerContext = createContext<ComposerContextValue | null>(null);

/** The composer around a content type's form. */
export function useComposerContext(): ComposerContextValue {
  const value = useContext(ComposerContext);
  if (!value) throw new Error("A composer form renders inside the composer.");
  return value;
}
