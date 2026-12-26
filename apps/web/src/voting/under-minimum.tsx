import { Button } from "@waveso/ui/button";

import { fmtTrust } from "@/components/amount";

export interface UnderMinimumProps {
  /** How many of the vote's stakes are. */
  count: number;
  /** The least MultiVault takes at once. */
  minimum: bigint;
  /** The total with which every stake reaches it. */
  needed: bigint;
  onRaise: () => void;
  /** Takes them out of the vote, when they are all new and others are left. */
  onLeaveOut?: () => void;
}

/**
 * Why a vote can't be sent yet, and the ways out. The split is the visitor's
 * to change, never the app's (ADRs 0052, 0175).
 */
export function UnderMinimum({
  count,
  minimum,
  needed,
  onRaise,
  onLeaveOut,
}: UnderMinimumProps) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-contrast"
    >
      {count === 1 ? "1 stake is" : `${count} stakes are`} under the{" "}
      {fmtTrust(minimum)} minimum.
      <span className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="outline" size="sm" onClick={onRaise}>
          Raise total to {fmtTrust(needed)}
        </Button>
        {onLeaveOut && (
          <Button variant="outline" size="sm" onClick={onLeaveOut}>
            Leave {count === 1 ? "it" : "them"} out
          </Button>
        )}
      </span>
    </div>
  );
}
