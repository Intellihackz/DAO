import type { NetworkStake } from "@intuition-box/core/intuition/stakes-of";

import { shortTrust } from "./short-trust";

export interface StakeWordsProps {
  stake: NetworkStake;
}

/** What someone staked on, as the end of a sentence that starts with their name. */
export function StakeWords({
  stake: { amount, what, isAgainst },
}: StakeWordsProps) {
  const isTaken = amount < 0n;
  return (
    <>
      {isTaken ? "took back" : "staked"}{" "}
      <span className="tabular-nums">{shortTrust(amount)}</span>{" "}
      {isTaken ? "from" : isAgainst ? "against" : "on"}{" "}
      <span className="text-contrast">
        {"atom" in what ? what.atom : what.claim.join(" ")}
      </span>
    </>
  );
}
