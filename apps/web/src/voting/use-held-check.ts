import { useCallback } from "react";

import { delegationClient } from "@intuition-box/core/delegation/rpc-client";
import { multivaultV2Abi } from "@intuition-box/core/intuition/abi";
import { INTUITION } from "@intuition-box/core/intuition/network";
import { useAccount } from "wagmi";

import { useCurveId } from "@/intuition/multivault";

import type { HeldShares } from "./plan-vote";

/**
 * Stops what was planned from an old holding, before anything is sent (ADR
 * 0176). The page shows what the indexer has, which can be behind the chain or
 * out of reach, and a stake already made would be made again. The two agree to
 * the last share, so any difference means the page is behind.
 */
export function useHeldCheck() {
  const { address } = useAccount();
  const curveId = BigInt(useCurveId());
  return useCallback(
    async (held: readonly HeldShares[]) => {
      if (!address) throw new Error("Connect a wallet first");
      const client = delegationClient();
      // the client folds them into a few requests, 4 for 250 claims
      const real = await Promise.all(
        held.map(({ termId }) =>
          client.readContract({
            address: INTUITION.multivault,
            abi: multivaultV2Abi,
            functionName: "getShares",
            args: [address, termId, curveId],
          }),
        ),
      ).catch((cause: unknown) => {
        throw new Error(
          "What you hold couldn’t be checked, so nothing was sent. Try again in a moment.",
          { cause },
        );
      });
      if (held.some(({ shares }, i) => shares !== real[i]))
        throw new Error(
          "What you hold has changed since this page read it, so nothing was sent. Check it, then try again.",
        );
    },
    [address, curveId],
  );
}
