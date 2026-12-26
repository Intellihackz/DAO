import { formatEther, type Hex } from "viem";

import { fmtTrust, parseAmount } from "@/components/amount";

import type { OpLine } from "./pending-operations-panel";
import { ClaimPosition, type ClaimSide, type VoteItem } from "./types";

/**
 * What a vote sends, as plain functions: the withdrawals and the deposits that
 * take what someone holds on a list of claims to the vote the form shows.
 */

/** A vote on a list of claims, as the form shows it. */
export interface Vote {
  /** What to hold on the list in all, in TRUST, as typed. */
  total: string;
  /** Each claim's share of it, by its term ID, from -100 (AGAINST) to 100 (FOR). */
  split: Record<string, number>;
}

/** The vote someone holds. */
export interface HeldVote extends Vote {
  /** The shares of each claim held, by its term ID, with their side. */
  shares: Record<string, string>;
  /** Changes with the shares held, and not with what they are worth. */
  key: string;
}

export type VoteNoteKind = "withdraw" | "flip" | "add" | "too-small";

export interface VotePlan {
  /** Sent first: they free the funds, and clear the old side of a flip. */
  redeems: Array<{
    termId: Hex;
    shares: bigint | "max";
    /** What those shares are worth, in wei. */
    assets: bigint;
    label: string;
    line: Omit<OpLine, "label">;
  }>;
  deposits: Array<{
    termId: Hex;
    side: ClaimSide;
    assets: bigint;
    label: string;
    line: Omit<OpLine, "label">;
  }>;
  withdrawals: number;
  flips: number;
  /** The stakes MultiVault would refuse, by claim. One holds back the whole vote. */
  tooSmall: Array<{ id: string; isHeld: boolean }>;
  /** The smallest total with which it would refuse none, in wei. */
  needed: bigint;
  /** Shares are set, of a total that can't be read: nothing is sent. */
  isAmountMissing: boolean;
  /** What happens to each claim, by its term ID. */
  notes: Record<string, { text: string; kind: VoteNoteKind }>;
}

/** The total a vote starts at while nothing is staked, in TRUST. */
const FIRST_TOTAL = 0.01;

/** The whole parts a total is shared in: fine enough for the smallest stake beside the largest. */
const PARTS = 1_000_000_000n;
const partsOf = (share: number) => BigInt(Math.round(Math.abs(share) * 1e7));

const divideUp = (a: bigint, b: bigint) => (a + b - 1n) / b;
/** Up to the 4 decimals `fmtTrust` shows. */
const roundUp = (wei: bigint) => divideUp(wei, 10n ** 14n) * 10n ** 14n;
const abs = (wei: bigint) => (wei < 0n ? -wei : wei);

/** What a vote stakes on a claim, in wei, AGAINST under 0. */
function stakeOn({ total, split }: Vote, id: string): bigint {
  const share = split[id] ?? 0;
  const stake = (parseAmount(total).wei * partsOf(share)) / PARTS;
  return share < 0 ? -stake : stake;
}

/** A total in TRUST, to 6 decimals, to be read in the field. */
const readable = (total: number) =>
  String(Number(total.toFixed(6)) || FIRST_TOTAL);

/** The vote someone holds on these claims, as the form shows it. */
export function heldVote(items: readonly VoteItem[]): HeldVote {
  const held = items.flatMap(
    ({ id, userPosition, userShares, positionDirection }) => {
      const worth = Number(formatEther(BigInt(userPosition ?? "0")));
      if (!worth) return [];
      const isAgainst = positionDirection === ClaimPosition.claimAgainst;
      return [{ id, stake: isAgainst ? -worth : worth, shares: userShares }];
    },
  );
  const staked = held.reduce((sum, { stake }) => sum + Math.abs(stake), 0);
  const total = readable(staked);
  const split: Vote["split"] = {};
  const shares: HeldVote["shares"] = {};
  for (const claim of held) {
    split[claim.id] = (claim.stake / Number(total)) * 100;
    shares[claim.id] = `${claim.stake > 0 ? "+" : "-"}${claim.shares}`;
  }
  return { total, split, shares, key: Object.entries(shares).join() };
}

/** Whether two votes read the same in the form, which shows a share to 2 decimals. */
export const isSameVote = (a: Vote, b: Vote): boolean =>
  parseAmount(a.total).wei === parseAmount(b.total).wei &&
  Object.keys({ ...a.split, ...b.split }).every(
    (id) =>
      Math.round((a.split[id] ?? 0) * 100) ===
      Math.round((b.split[id] ?? 0) * 100),
  );

/** Stakes as shares of a total. */
const sharesOf = (stakes: Array<[id: string, wei: bigint]>, total: string) => {
  const inAll = Number(parseAmount(total).wei);
  return Object.fromEntries(
    stakes.map(([id, wei]) => [id, (Number(wei) / inAll) * 100]),
  );
};

/**
 * A vote that stays in the form, being set or not all of it sent, moved onto
 * what is held now. A claim nobody touched is as it is held. Any other keeps
 * the stake set on it, and is left alone once it got that, less a fee. The
 * total stays as typed, and grows when they don't fit in it any more.
 *
 * `from` is what is held, as shares of that total. A claim the vote leaves
 * alone has the same number in both, which `planVote` goes by.
 */
export function carryOver(
  vote: Vote,
  from: HeldVote,
  held: HeldVote,
): { vote: Vote; from: HeldVote } {
  const claims = Object.keys({ ...vote.split, ...held.split }).map((id) => {
    const set = stakeOn(vote, id);
    const was = stakeOn(from, id);
    const now = stakeOn(held, id);
    const isUntouched = abs(set - was) <= abs(was) / 1000n;
    const hasChanged = from.shares[id] !== held.shares[id];
    const isReached = hasChanged && abs(now - set) <= abs(now) / 50n;
    const next = isUntouched && hasChanged ? now : set;
    return { id, next, held: isUntouched || isReached ? next : now };
  });
  const typed = parseAmount(vote.total).wei;
  const needed = claims.reduce((sum, { next }) => sum + abs(next), 0n);
  const total =
    needed > typed ? readable(Number(formatEther(needed))) : vote.total;
  return {
    vote: {
      total,
      split: sharesOf(
        claims.map((c) => [c.id, c.next]),
        total,
      ),
    },
    from: {
      ...held,
      total,
      split: sharesOf(
        claims.map((c) => [c.id, c.held]),
        total,
      ),
    },
  };
}

/** The vote without what was set on one claim, which is as it is held again. */
export const leaveAlone = (vote: Vote, from: HeldVote, id: string): Vote => ({
  ...vote,
  split: { ...vote.split, ...sharesOf([[id, stakeOn(from, id)]], vote.total) },
});

/** What the page says is held of a term, FOR or AGAINST a claim, in shares. */
export interface HeldShares {
  termId: Hex;
  shares: bigint;
}

/** What the page says is held on both sides of each claim, the side with nothing too. */
export const heldShares = (items: readonly VoteItem[]): HeldShares[] =>
  items.flatMap(({ id, counterTermId, userShares, positionDirection }) => {
    const shares = BigInt(userShares ?? "0");
    const isAgainst = positionDirection === ClaimPosition.claimAgainst;
    return [
      { termId: id, shares: isAgainst ? 0n : shares },
      { termId: counterTermId, shares: isAgainst ? shares : 0n },
    ];
  });

/** One claim's part in a vote. */
interface Stake {
  /** What is held on the side voted for, which only the difference is added to. */
  kept: bigint;
  parts: bigint;
  /** A difference this small is nobody's choice. */
  noise: bigint;
}

const addedBy = ({ kept, parts }: Stake, total: bigint) =>
  (total * parts) / PARTS - kept;

/** Whether what it adds is under what MultiVault takes at once. */
const isRefused = (stake: Stake, total: bigint, minDeposit: bigint) => {
  const added = addedBy(stake, total);
  return added > stake.noise && added < minDeposit;
};

/** The smallest total, from this one up, with which none of the stakes is refused. */
function neededTotal(stakes: Stake[], from: bigint, minDeposit: bigint) {
  let total = from;
  // raising it for one can turn what another withdrew into too small a stake;
  // each turn settles one of them for good
  for (;;) {
    const refused = stakes.filter((s) => isRefused(s, total, minDeposit));
    if (refused.length === 0) return total;
    for (const { kept, parts } of refused) {
      const enough = roundUp(divideUp((kept + minDeposit) * PARTS, parts));
      if (enough > total) total = enough;
    }
  }
}

export interface PlanVoteOptions {
  items: readonly VoteItem[];
  vote: Vote;
  /** The held vote it was set from, while the form shows one's own. */
  from?: Vote;
  /** The least MultiVault takes at once, in wei. */
  minDeposit: bigint;
}

/**
 * Compares each claim's share of the total with what is held on it.
 *
 *  - no share, with a stake held → withdraws it all
 *  - the side held, lower        → withdraws the difference
 *  - the side held, higher       → stakes the difference
 *  - the other side, a flip      → withdraws it all, then stakes the share,
 *    since MultiVault forbids holding both sides at once
 *
 * A vote is sent as it is shown, or not at all (ADRs 0052, 0175). Shares of a
 * total that can't be read send nothing, and never read as a withdrawal; one
 * stake under the minimum holds back the others.
 *
 * Someone's own vote opens on what they hold, so a claim left as it was is
 * left alone, whatever its price did since, and any other difference is
 * theirs, down to a thousandth of the stake. Without `from` the vote was never
 * quite what is held, and 2% covers what a fee or a price moves by itself.
 */
export function planVote({
  items,
  vote,
  from,
  minDeposit,
}: PlanVoteOptions): VotePlan {
  const { wei: total, problem } = parseAmount(vote.total);
  const plan: VotePlan = {
    redeems: [],
    deposits: [],
    withdrawals: 0,
    flips: 0,
    tooSmall: [],
    needed: 0n,
    isAmountMissing:
      !!problem && Object.values(vote.split).some((share) => share !== 0),
    notes: {},
  };
  if (plan.isAmountMissing) return plan;

  const stakes: Stake[] = [];
  for (const item of items) {
    const { id, subject: label } = item;
    const share = vote.split[id] ?? 0;
    const parts = partsOf(share);
    const target = (total * parts) / PARTS;
    const side =
      target === 0n
        ? null
        : share > 0
          ? ClaimPosition.claimFor
          : ClaimPosition.claimAgainst;
    const current = BigInt(item.userPosition ?? "0");
    const shares = BigInt(item.userShares ?? "0");
    const heldSide = shares > 0n ? (item.positionDirection ?? null) : null;
    const termOf = (of: ClaimSide) =>
      of === ClaimPosition.claimAgainst ? item.counterTermId : id;

    const isFlip = !!heldSide && !!side && heldSide !== side;
    const kept = isFlip ? 0n : current;
    const stake: Stake = { kept, parts, noise: kept / (from ? 1000n : 50n) };
    if (side) stakes.push(stake);

    // nobody touched it: whatever became of it since isn't this vote's doing
    if (from && stakeOn(vote, id) === stakeOn(from, id)) continue;

    if (!side) {
      if (!heldSide) continue;
      const held = heldSide.toUpperCase();
      plan.redeems.push({
        termId: termOf(heldSide),
        shares: "max",
        assets: current,
        label,
        line: {
          kind: "withdraw",
          text: `withdraw all ${held} (${fmtTrust(current)})`,
        },
      });
      plan.withdrawals++;
      plan.notes[id] = {
        kind: "withdraw",
        text: `Pending withdrawal: your whole ${held} position (${fmtTrust(current)})`,
      };
      continue;
    }

    const to = side.toUpperCase();
    const added = addedBy(stake, total);
    if (isRefused(stake, total, minDeposit)) {
      plan.tooSmall.push({ id, isHeld: !!heldSide });
      plan.notes[id] = {
        kind: "too-small",
        text: `${kept ? "Adds less than" : "Under"} the ${fmtTrust(minDeposit)} minimum`,
      };
    } else if (isFlip) {
      const was = heldSide.toUpperCase();
      plan.redeems.push({
        termId: termOf(heldSide),
        shares: "max",
        assets: current,
        label,
        line: {
          kind: "flip",
          text: `withdraw all ${was} (${fmtTrust(current)}) to flip`,
        },
      });
      plan.deposits.push({
        termId: termOf(side),
        side,
        assets: target,
        label,
        line: { kind: "flip", text: `stake ${fmtTrust(target)} ${to} to flip` },
      });
      plan.flips++;
      plan.notes[id] = {
        kind: "flip",
        text: `Pending flip: withdraw ${fmtTrust(current)} ${was}, then stake ${fmtTrust(target)} ${to}`,
      };
    } else if (added > (from ? 0n : stake.noise) && added >= minDeposit) {
      plan.deposits.push({
        termId: termOf(side),
        side,
        assets: added,
        label,
        line: {
          kind: "add",
          text: `${heldSide ? "add" : "stake"} ${fmtTrust(added)} ${to}`,
        },
      });
      plan.notes[id] = {
        kind: "add",
        text: heldSide
          ? `Adding ${fmtTrust(added)} ${to} (total ${fmtTrust(target)})`
          : `Staking ${fmtTrust(added)} ${to}`,
      };
    } else if (-added > stake.noise) {
      plan.redeems.push({
        termId: termOf(side),
        // the same part of the shares as of what they are worth
        shares: (shares * -added) / current,
        assets: -added,
        label,
        line: {
          kind: "withdraw",
          text: `withdraw ${fmtTrust(-added)} of ${fmtTrust(current)} ${to}`,
        },
      });
      plan.withdrawals++;
      plan.notes[id] = {
        kind: "withdraw",
        text: `Pending withdrawal: ${fmtTrust(-added)} of your ${fmtTrust(current)} ${to} position`,
      };
    }
  }

  if (plan.tooSmall.length > 0)
    plan.needed = neededTotal(stakes, total, minDeposit);
  return plan;
}
