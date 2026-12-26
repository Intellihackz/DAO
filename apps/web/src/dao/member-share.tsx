import { NoValue } from "@intuition-box/ui/no-value";
import { Skeleton } from "@waveso/ui/skeleton";

import { pct } from "@/voting/ranking";

export interface MemberShareProps {
  /** The part of a member's vote it got on average, −1 to 1; undefined while it is read, null when it can't be. */
  share?: number | null;
  /** How many of the members voted, "3 of 12 members voted". */
  turnout: string;
}

/** What the members' vote gives a claim, one member one vote, in a view's row. */
export function MemberShare({ share, turnout }: MemberShareProps) {
  if (share === undefined) return <Skeleton className="h-4 w-20 rounded-sm" />;
  return (
    <span title={`The part of a member’s vote it got, on average. ${turnout}.`}>
      Members{" "}
      {share === null ? (
        <NoValue label="unknown" />
      ) : (
        <span className="text-contrast tabular-nums">{pct(share)}%</span>
      )}
    </span>
  );
}
