import {
  sharesOf,
  vaultOf,
  type TripleWithPositions,
} from "../intuition/queries";

/** What is staked on a claim, in wei, and where the visitor stands. */
export interface Support {
  for: bigint;
  against: bigint;
  /** How many accounts hold a stake on either side. */
  backers: number;
  /** The side the visitor holds; null with no stake, or no wallet. */
  mine: "for" | "against" | null;
}

/**
 * What accounts staked in a vault. One that nobody holds still has the few wei
 * MultiVault locked in it when the claim was created: nobody's stake.
 */
const stakeIn = (vault: ReturnType<typeof vaultOf>): bigint =>
  vault && vault.position_count > 0 ? BigInt(vault.total_assets) : 0n;

/** The stakes on a claim, as the indexer's vaults hold them. */
export function supportOf(
  claim: Pick<
    TripleWithPositions,
    "term" | "counter_term" | "positions" | "counter_positions"
  >,
): Support {
  const forVault = vaultOf(claim.term);
  const againstVault = vaultOf(claim.counter_term);
  return {
    for: stakeIn(forVault),
    against: stakeIn(againstVault),
    backers:
      (forVault?.position_count ?? 0) + (againstVault?.position_count ?? 0),
    mine:
      sharesOf(claim.positions) > 0n
        ? "for"
        : sharesOf(claim.counter_positions) > 0n
          ? "against"
          : null,
  };
}

/** FOR less AGAINST: what ranks one proposal before another. */
export const netSupport = (support: Support): bigint =>
  support.for - support.against;
