import { Fragment } from "react";

import { Kbd, KbdGroup } from "@waveso/ui/kbd";

import { useSingleKeys } from "@/lib/single-keys";

export interface KeysProps {
  /** The keys, in the order they are pressed: one alone, or G and then another. */
  keys: readonly string[];
}

/** The keys of a shortcut, "G then Q", dimmed while the visitor has turned it off. */
export function Keys({ keys }: KeysProps) {
  const hasSingleKeys = useSingleKeys();
  const isOff = !hasSingleKeys && keys.every((key) => key.length === 1);
  return (
    <KbdGroup className={isOff ? "opacity-30" : undefined}>
      {keys.map((key, i) => (
        <Fragment key={key}>
          {i > 0 && <span className="font-sans text-xs">then</span>}
          {/* on the line picked in a menu, which has a cap's own color */}
          <Kbd className="in-data-highlighted:bg-surface">{key}</Kbd>
        </Fragment>
      ))}
    </KbdGroup>
  );
}
