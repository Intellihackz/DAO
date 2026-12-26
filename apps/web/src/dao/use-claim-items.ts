import { signalSplit, type LineSignal } from "@intuition-box/core/dao/budget";
import type { DaoClaimKind } from "@intuition-box/core/dao/claims";
import { formatEther } from "viem";

import { claimItems, type ClaimItem } from "./claim-view";
import { useDaoClaims, useDaoStandings } from "./dao-claims";

/** The claims of one kind as a view's items, with the claims behind them to stake on. */
function useClaimItems(kind: DaoClaimKind, userAddress?: string) {
  const claims = useDaoClaims(kind, userAddress);
  return {
    items: claimItems(claims.data?.triples ?? []),
    claims: claims.data,
    isLoading: claims.isLoading,
    error: claims.error,
  };
}

/** The values, each with the members' vote beside everyone's stakes. */
export function useValues(userAddress?: string) {
  const values = useClaimItems("value", userAddress);
  const standings = useDaoStandings("value");
  const { memberVoters, isLoading, error } = standings;
  const netOf = new Map(standings.standings.map((s) => [s.tripleId, s.net]));
  const shareOf = (claimId: string) =>
    isLoading
      ? undefined
      : error
        ? null
        : // nobody voted yet: no part of a vote to give
          (netOf.get(claimId) ?? 0) / Math.max(1, memberVoters);
  return {
    ...values,
    items: values.items.map((item) => ({
      ...item,
      memberShare: shareOf(item.claimId),
    })),
    standings,
  };
}

/** A budget line, with the part of the budget its support asks for (glossary, Signal). */
export interface BudgetLineItem extends ClaimItem {
  signal: LineSignal;
}

export function useBudgetLines(userAddress?: string) {
  const lines = useClaimItems("budgetLine", userAddress);
  // shares of a whole, so floats are fine (CLAUDE.md)
  const signals = signalSplit(
    lines.items.map((item) => ({
      id: item.id,
      for: Number(formatEther(item.support?.for ?? 0n)),
      against: Number(formatEther(item.support?.against ?? 0n)),
    })),
  );
  return {
    ...lines,
    items: lines.items.map((item, i): BudgetLineItem => ({
      ...item,
      signal: signals[i],
    })),
  };
}
