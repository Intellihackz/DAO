# 0175. A vote is sent as it is shown, or not at all

**Status:** Proposed (Claude, 2026-12-23).
**Date:** 2026-12-23
**Extends:** 0052 (an own vote with a refused line is blocked whole), to the form itself
**Amends:** 0026, which says the form leaves out the stakes under the minimum, and 0145, on what an
empty amount does in the sliders
**Details:** `apps/web/src/voting/plan-vote.ts` and its tests,
`apps/web/src/voting/stake-distribution.tsx`, `apps/web/src/voting/under-minimum.tsx`,
`apps/web/src/components/amount-input.tsx`

## Context

A vote on a list is a total and a split, each claim's share of that total. The form sent something
else than what it showed in three cases.

- **A total being typed.** The form kept each stake's amount by rescaling its share from the text
  before. Going through "" or "0" on the way to "0.5" set every share to 0. With stakes held, the
  button then read "Update vote (2 withdrawals)", and worked.
- **A total it couldn't read**, "5 " with a space after it, counted as a total of 0, which withdraws
  everything. chenyiheng162-byte found this one on pull request 106.
- **A stake under MultiVault's minimum** was dropped, and the rest was sent. A 60/40 vote could land
  as 100/0, and a voice is its split. The form starts at a total of 0.01, which is that minimum, so
  a first vote on two entries could not be sent at all, and nothing said why.

## Decision

- **The split is the vote, and the total only scales it.** Typing a total never moves a share. A
  higher one adds to every stake and a lower one withdraws from each, as on one item (ADR 0145).
- **A total that can't be read sends nothing, and neither does 0.** Withdrawing it all is asked for by
  clearing the shares, or with "Redeem now".
- **A stake under the minimum holds back the whole vote**, before anything is signed. An addition to a
  stake counts too, since MultiVault takes it on its own. The form says how many there are, and
  offers the total that carries the split, or leaving them out. It never does either by itself.
- **One's own vote follows what is held**, its total included. A claim left as it was is left alone,
  whatever its price did since. A vote sent in part stays in the form, to send the rest.
- **One field for an amount of TRUST, in every form.** It holds digits and one dot. A comma becomes
  the dot, since it is the only decimal key of a phone set to many regions, and spaces are left out.

## Alternatives considered

- **Keeping each stake's amount as the total changes**, from the last total that could be read. It
  leaves room for a new entry without touching the others. It also undoes the split of a first vote
  and of a perspective one starts from, where the shares are all there is, and a lower total means
  lowering every slider by hand.
- **Raising the total by itself** to what the split needs. Nobody stakes more than they typed.
- **Raising a small stake to the minimum, or dropping it.** Both change the vote (ADR 0026 refuses
  them for a carried voice for the same reason).

## Consequences

- To make room for a new entry one raises the total, then lowers the others' shares. Each card says
  what it adds before anything is sent.
- A quest's entries, the quest proposals, the people, the values and the budget lines all go through
  `planVote`, on a list or alone. It has no React and is tested directly.
- `planOwnVote` still refuses a small line, for a minimum raised between the form and the
  transaction.
