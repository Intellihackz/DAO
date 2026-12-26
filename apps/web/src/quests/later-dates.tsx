import type { LaterDateHolder } from "@intuition-box/core/quests/schedule";

import { PersonLink } from "@/components/person-link";
import { useAccountNames } from "@/members/use-account-names";

export interface LaterDatesProps {
  holders: LaterDateHolder[];
}

/**
 * Says to an admin why a quest shows other dates than their own: another
 * admin holds later ones, which count until they redeem them (ADR 0171).
 */
export function LaterDates({ holders }: LaterDatesProps) {
  const { nameOf } = useAccountNames(holders.map((h) => h.admin));
  return holders.map(({ admin, hasLaterStart, hasLaterEnd }) => {
    const hasBoth = hasLaterStart && hasLaterEnd;
    return (
      <p key={admin} className="mt-2 text-warning">
        <PersonLink address={admin} name={nameOf(admin)} hasFace={false} />{" "}
        holds a later{" "}
        {hasBoth ? "start and end" : hasLaterStart ? "start" : "end"}, which{" "}
        {hasBoth ? "count" : "counts"} instead of yours. Ask them to redeem{" "}
        {hasBoth ? "them" : "it"}.
      </p>
    );
  });
}
