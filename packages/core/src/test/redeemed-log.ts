import { encodeAbiParameters, encodeEventTopics, type Address } from "viem";

import { FRAMEWORK } from "../delegation/framework";
import { REDEEMED_DELEGATION } from "../delegation/redeemed-votes";

/** A `RedeemedDelegation` log as the DelegationManager emits it (framework v1.3.0). */
export function redeemedLog(
  rootDelegator: Address,
  redeemer: Address,
  address: Address = FRAMEWORK.delegationManager,
) {
  const topics = encodeEventTopics({
    abi: [REDEEMED_DELEGATION],
    eventName: "RedeemedDelegation",
    args: { rootDelegator, redeemer },
  });
  const data = encodeAbiParameters(REDEEMED_DELEGATION.inputs.slice(2), [
    {
      delegate: redeemer,
      delegator: rootDelegator,
      authority: `0x${"ff".repeat(32)}`,
      caveats: [],
      salt: 1n,
      signature: "0x",
    },
  ]);
  return { address, topics, data };
}
