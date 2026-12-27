import {
  readItemClaims,
  type KnownClaim,
} from "@intuition-box/core/dao/activity";
import { INTUITION } from "@intuition-box/core/intuition/network";
import { useQuery } from "@tanstack/react-query";

import { indexerRequest } from "@/delegation/use-delegation-env";
import { askAgain, readOf } from "@/intuition/use-intuition-query";

const NONE: readonly KnownClaim[] = [];

/** Every claim members decide something on: one read for the feeds and the inbox. */
export const itemClaimsQuery = () => ({
  // under the graph's key, so a transaction of the visitor's refreshes it
  queryKey: ["intuition", INTUITION.key, "item-claims"],
  queryFn: () => readItemClaims(indexerRequest),
  staleTime: 60_000,
});

/** The same for a feed. `settled` is false while the read is pending. */
export function useItemClaims(enabled: boolean): {
  settled: boolean;
  claims: readonly KnownClaim[];
  error: unknown;
} {
  const { data, error } = readOf(
    useQuery({ ...itemClaimsQuery(), enabled, refetchInterval: askAgain() }),
  );
  return { settled: !!data, claims: data ?? NONE, error };
}
