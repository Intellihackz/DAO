# 0144. Values and budget lines are rows of the view, each with a page

**Status:** Proposed (Claude, 2026-12-23, asked for by Saulo). Amends D19 of
[plan/dao-app.md](../plan/dao-app.md).
**Date:** 2026-12-23
**Details:** `apps/web/src/dao/values-page.tsx`, `apps/web/src/dao/budget-lines.tsx`,
`apps/web/src/dao/claim-page.tsx`, `apps/web/src/components/item-page.tsx`,
`apps/web/src/voting/stake-from-perspective.tsx`

## Context

The Values page was the vote itself. Before the first value came a paragraph, a button, a
perspective menu, an amount to split and a line on what a claim is, and the twenty values followed
as tall cards with sliders, ten to a page. The budget lines had two lists, the split their stakes
ask for and the cards to stake on. No value and no line could be linked to.

The quests and the members are rows of one view (ADR 0143, and "Views" in
[brainstorm/dao-and-content-types.md](../brainstorm/dao-and-content-types.md)), and values and
budget lines are content types too. D19 gave the values a perspective menu, with everyone's stakes,
the members' vote or one's own, and none of the three may be lost.

## Decision

- **A value and a budget line are rows of the view**, with what they mean under their name, since a
  value is its meaning as much as its name. Both have one stage, Proposed, as nothing decides on
  them yet. A content type with one stage shows no stages to pick from.
- **A value's row shows both readings side by side**, everyone's stakes and the members' vote, one
  member one vote. The order menu ranks by either, "Most support" first as before.
- **The perspective menu stays where a vote starts**, in "Stake on several", which fills the sliders
  from everyone's stakes, the members' vote or one's own.
- **A budget line's row leads with what its support asks for**, in dollars a month and as a part of
  the budget. That replaces the list of the split. The lines keep counting everyone's stakes only,
  as D19 left them.
- **Each has a page**, `/values/<term ID>` and `/budget/<term ID>`, by its atom, as a quest has. It
  shows what the item means, its properties in a panel beside it, and the staking on it alone. The
  composer's notice leads there once the graph has the item.
- **The panel and the layout are one component, `ItemPage`.** The quest's and the person's pages
  move onto it in phase 5.

## Alternatives considered

- **The perspective as a filter of the whole view**, as it was. It hides one reading to show the
  other, and where members and money disagree is what one wants to see.
- **Showing the split in force as live budget lines.** It is documented and not on-chain, so its
  lines have no term ID, no page and no stake.
- **The claim's term ID in the address.** The item is what people mean, and it keeps its address
  under another claim, as a quest does.
- **Cards by default for the values.** The board shows them, one press away, and the list shows ten
  values in the height of three cards.

## Consequences

- `?view=members` on `/values` no longer changes the list. It does in "Stake on several".
- A list of values can be shared by the members' vote, with `?order=members`.
- The same item proposed under both labels of the DAO's atom shows once, by its most staked claim.
- "What members ask for" still counts the stakes of people who aren't members. Whether the lines
  should count the members' vote is open.
