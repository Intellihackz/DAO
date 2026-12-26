import { readBuiltApps } from "@intuition-box/core/intuition/built-apps";
import { INTUITION } from "@intuition-box/core/intuition/network";
import { readPulse } from "@intuition-box/core/intuition/pulse";
import {
  latestByAccount,
  readActiveAccounts,
  readLatestStakes,
  readStakesOf,
} from "@intuition-box/core/intuition/stakes-of";
import { readWorth } from "@intuition-box/core/intuition/worth";
import { useQuery } from "@tanstack/react-query";

import { indexerRequest } from "@/delegation/use-delegation-env";
import { useCurveId } from "@/intuition/multivault";

/** What the home reads of Intuition as a whole, on the visitor's network. Not of the DAO, so a stake there doesn't ask for it again. */
const keyOf = (...key: unknown[]) => ["network", INTUITION.key, ...key];

const MINUTE = 60_000;
/** It moves slowly, and one looks at it more than once a day. */
const SLOW = {
  staleTime: 5 * MINUTE,
  retry: 1,
  refetchOnWindowFocus: false,
} as const;

/** What the network holds, how much is staked on it by day, and the price of TRUST. */
export const usePulse = () =>
  useQuery({
    queryKey: keyOf("pulse"),
    queryFn: () => readPulse(indexerRequest, new Date()),
    ...SLOW,
  });

/** The apps built on Intuition, the most backed first. */
export function useBuiltApps(limit: number) {
  const curveId = useCurveId();
  return useQuery({
    queryKey: keyOf("built-apps", curveId, limit),
    queryFn: () => readBuiltApps(indexerRequest, { curveId, limit }),
    ...SLOW,
  });
}

/** What was staked on last, anywhere on the network: read again every half a minute, while one looks. */
export const useLatestStakes = () =>
  useQuery({
    queryKey: keyOf("latest-stakes"),
    queryFn: () => readLatestStakes(indexerRequest, 5),
    refetchInterval: MINUTE / 2,
    retry: 1,
  });

/** Everyone who staked in the last week, each with their latest stake. */
export const useActiveAccounts = (enabled: boolean) =>
  useQuery({
    queryKey: keyOf("active-accounts"),
    queryFn: () => readActiveAccounts(indexerRequest, new Date()),
    enabled,
    ...SLOW,
  });

/** Stakes read to say what a circle of people did last: some make many in a row. */
const CIRCLE_STAKES = 80;

/** What some people staked on last, anywhere on the network, one line each. */
export const useStakesOf = (accounts: readonly string[]) =>
  useQuery({
    queryKey: keyOf("stakes-of", [...accounts].sort().join(",")),
    queryFn: async () =>
      latestByAccount(
        await readStakesOf(indexerRequest, accounts, CIRCLE_STAKES),
      ),
    enabled: accounts.length > 0,
    ...SLOW,
  });

/** What an account's stakes are worth, everywhere on the network. */
export const useWorth = (account: string) =>
  useQuery({
    queryKey: keyOf("worth", account),
    queryFn: () => readWorth(indexerRequest, account),
    ...SLOW,
  });
