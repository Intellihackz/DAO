import type { ClaimHint } from "@/voting/types";

/** What a membership claim says, for the lists one stakes on. */
export const MEMBERSHIP_CLAIM: ClaimHint = {
  noun: "account",
  stakes:
    "Staking FOR says this person should be a member, AGAINST says they shouldn’t.",
};
