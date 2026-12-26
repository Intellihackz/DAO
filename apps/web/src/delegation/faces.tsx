import type { Who } from "@intuition-box/core/delegation/atlas-signals";
import { AccountAvatar } from "@intuition-box/ui/account-avatar";

/** Faces stacked beside a count. */
const FACES = 4;

export interface FacesProps {
  who: Who;
}

/** The first faces of a list, overlapping: who is behind a number, at a glance. */
export function Faces({ who }: FacesProps) {
  const members = new Set(who.members);
  return (
    <span aria-hidden className="inline-flex items-center pl-1">
      {who.accounts.slice(0, FACES).map((a) => (
        <span key={a} className="-ml-1 inline-flex">
          <AccountAvatar
            address={a}
            size="inline"
            member={members.has(a)}
            stacked
          />
        </span>
      ))}
    </span>
  );
}
