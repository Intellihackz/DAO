import type { Hex } from "viem";

/** Which side of a claim a position is on. */
export const ClaimPosition = {
  claimFor: "for",
  claimAgainst: "against",
} as const;

export type ClaimSide = (typeof ClaimPosition)[keyof typeof ClaimPosition];

/**
 * Display currency. Intuition V2 stakes are denominated in TRUST (tTRUST on
 * testnet), see `INTUITION.currencySymbol`. There is no USD conversion: the old
 * ETH/$ toggle used the ETH price, which says nothing about TRUST.
 */
export type SupportedCurrency = string;

/** What the claims of a list have in common, said once above it. */
export interface ClaimHint {
  /** What each claim is about, "entry". */
  noun: string;
  /** What FOR and AGAINST say of it. */
  stakes: string;
}

export interface VoteItem {
  /** triple term_id (FOR side) */
  id: Hex;
  /** counter-triple term_id (AGAINST side) */
  counterTermId: Hex;
  numPositionsFor: number;
  numPositionsAgainst: number;
  /** wei strings (total_assets of each side) */
  totalTVL: string;
  tvlFor: string;
  tvlAgainst: string;
  currency: SupportedCurrency;
  subject: string;
  /** the subject atom's description and link (schema.org Thing), if any */
  subjectDescription?: string;
  subjectUrl?: string;
  predicate: string;
  object: string;
  votesCount: number;
  /** connected user's shares on the side they hold (wei string) */
  userShares?: string;
  /** value of those shares in assets (wei string) */
  userPosition?: string;
  positionDirection?: (typeof ClaimPosition)[keyof typeof ClaimPosition];
  /** current share price of each side (wei string, 1e18 = 1 asset/share) */
  forSharePrice: string;
  againstSharePrice: string;
}
