# 0174. A quest is one page with sections

**Status:** Accepted (Saulo, 2026-12-23, "Yes, one page").
**Date:** 2026-12-23
**Details:** `apps/web/src/quests/quest-page.tsx`, `apps/web/src/quests/quest-panel.tsx`,
`apps/web/src/quests/quest-entries.tsx`, `apps/web/src/quests/quest-results.tsx`,
`apps/web/src/components/item-page.tsx`, `apps/web/src/routes/quest-tab-redirect.ts`

## Context

A quest had four tabs, Overview, Vote, Details and Activity. Three of them showed its title, each in
its own way. The brief was on two, the reward on three and the results on three. One read what to do
on one tab, voted on another, and looked for the dates on a third. A quest was the only content type
with tabs, as members, values and budget lines have one page each (ADRs 0143, 0144).

The brainstorm left the choice open, one page with sections as Linear's issue page, or today's tabs
([open point 4](../brainstorm/dao-and-content-types.md)).

## Decision

- **A quest is one page, `/quests/<term ID>`**, on the layout of every item, `ItemPage`. What it asks
  for comes first, with the brief and, while it runs, "Submit an entry". Its stage, dates, reward,
  entries, support and proposer are in the panel beside it, which stays in view and links to the
  sections.
- **The stage decides the sections and their order.** A proposal shows the staking on it. An upcoming
  quest shows its countdown. A live one shows its entries to vote on, then the results so far, and
  its participation. An ended one shows its results first, then the entries as the members' votes
  ranked them, and its participation. The activity closes every one.
- **The activity starts with the proposal.** It tells who proposed the quest and who backed it,
  besides its entries and their votes.
- **The address of each old tab leads to its section, for good** (301). `/vote` leads to `#entries`
  and `/activity` to `#activity`, the query kept. The page holds that section in sight while what is
  above it loads, until the reader moves.
- **A section far down is read as one gets near it**, the participation and the activity, so opening a
  quest doesn't read everything at once.
- **An admin sees "Schedule this quest" in the panel of a proposal.** It opens the form on that
  quest.

## Alternatives considered

- **Keeping the tabs with one header above them.** The title would show once, but one would still
  vote away from the brief, and the dates and the reward would still need a place on each tab.
- **The vote on a page of its own, linked from the quest.** It is what most people come for while the
  quest runs, so it stands first there instead.
- **A line of links that sticks to the top.** The panel stays in view on a wide screen, and holds
  them.

## Consequences

- The four tab routes, their layout and their bar are gone. The results of a live quest and of an
  ended one are one component.
- The per-place prizes of the first quests (`First Place` and the two others) are no longer read as a
  reward when the total is missing. Every quest on both networks has the total.
- The vote list pages only past ten entries, wherever it shows.
- The people's page keeps its card for now. It moves onto the same layout next.
