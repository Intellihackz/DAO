# 0145. One item is staked on with a side and an amount

**Status:** Proposed (Claude, 2026-12-23, asked for by Saulo).
**Date:** 2026-12-23
**Details:** `apps/web/src/voting/one-claim-form.tsx`,
`apps/web/src/voting/stake-distribution.tsx`, `apps/web/src/voting/stake-on-one.test.tsx`

## Context

A quest proposal, a person, a value and a budget line each have a page with one claim to stake on.
That page reused the list a quest's entries are voted on with. For one claim it asked for a total
"split across this list", then for a slider pushed to a percentage of it, with a bar of what was
placed, a sentence on what each card is, and the item's title and description a second time. Staking
0.01 took an amount and a slider dragged all the way to 100%.

## Decision

- **On its own page an item is staked on with a side and an amount.** FOR and AGAINST each say what
  they hold and from how many accounts. The claim stands above them as its three atoms.
- **No side is picked for the visitor**, so nobody stakes on one by pressing a button.
- **The amount is what one wants staked in all.** It starts at the stake held, so raising it adds
  the difference, lowering it withdraws it, and the other side switches.
- **The button says what it sends**, "Stake 0.5 TRUST FOR", "Add 3 TRUST FOR", "Switch to AGAINST".
- **An amount left empty, at zero or under the protocol's minimum sends nothing.** In the sliders it
  read as a target of zero, which withdrew the whole stake, until ADR 0175.
- **The transactions are the ones of the list.** The side is a slider at one of its two ends, so the
  same plan withdraws, then stakes.

## Alternatives considered

- **Keeping the slider, with the rest hidden.** A share of an amount means nothing when one claim
  takes it all.
- **A form with its own calls to MultiVault.** It would be a second set of rules on flips, minimum
  deposits and rounding.
- **FOR picked by default.** Quicker, but it presses for one answer to a question.

## Consequences

- The quest proposal, the person, the value and the budget line change together, through
  `StakeOnOne`.
- Once a stake lands, the amount follows what it is worth, less the entry fee, so the form doesn't
  offer to add the fee back.
- A quest's vote and "Stake on several" keep the sliders.
