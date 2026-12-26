# 0171. A quest is scheduled on its own page

**Status:** Proposed (Claude, 2026-12-23, asked for by Saulo). Amends 0074 for the schedule, and 0075.
**Date:** 2026-12-23
**Details:** `apps/web/src/quests/schedule-quest.tsx`, `apps/web/src/quests/later-dates.tsx`,
`apps/web/src/quests/ontology.ts`, `apps/web/src/routes/schedule-redirect.ts`,
`packages/core/src/quests/quest-days.ts`, `laterDateHolders` in `packages/core/src/quests/schedule.ts`

## Context

An admin scheduled a quest on a page of its own, `/schedule`, the only one the menu kept for admins.
There they picked the proposal from a list of titles, with nothing on what each asks for or who backs
it, which its own page shows. The brainstorm puts an admin's decision in the panel of the item it is
about, as Linear does ([the item page](../brainstorm/dao-and-content-types.md)).

After scheduling, that page named the admins whose later dates still counted instead of the new ones
(ADR 0075), and stayed open to do so (ADR 0074). It said it once, and only to the admin who had just
scheduled. Nothing told why a quest showed other dates than their own to an admin who came back later.
On mainnet that becomes common, as the DAO's Safe will hold a quest's dates beside the admin's.

## Decision

- **An admin schedules a proposal from the panel of its page.** "Schedule this quest" opens the days
  and the reward there, at the next free week and the usual reward. Nobody else sees it. Once the
  graph has the schedule, the same page is the upcoming quest's.
- **The menu and ⌘K have no page for admins only.** `/schedule?quest=<term ID>` leads to that quest,
  and `/schedule` to the proposals.
- **What it publishes doesn't change** (ADRs 0002, 0009, 0010, 0011). The form says before anything is
  signed when entries open and close, with the days of the week, and what the top three share.
- **A reward is set once.** The app reads one reward claim of a quest, so a second one could be
  ignored. When an admin has already set it, as after a schedule stopped halfway, the form shows it and
  publishes the dates alone. A reward is a whole amount, so "1,500" is never read as 1.5.
- **The form refuses a last day that has passed, and says when another quest runs on some of the days.**
  It doesn't refuse those, since nothing stops two quests from running at once.
- **A quest's page tells an admin whose later dates hide theirs**, for as long as they do. It reads
  this from the same claims as the dates it shows, so the two always agree.

## Alternatives considered

- **Keep `/schedule` for admins, out of the menu.** Two places to do one thing, and the page would
  still leave out what the proposal's page says.
- **The days and the reward always open in the panel.** An admin mostly reads a proposal or stakes on
  it. The fields would look like dates it already has.
- **A dialog, as the composer's.** The composer makes something new. This decides about the page under
  it, which the admin may want to read while choosing.
- **Keep the check on chain when scheduling, and show it on the page until it is left.** On a proposal
  no admin holds a start yet, so it would almost never say anything, and it would miss an admin who
  schedules at the same moment.

## Consequences

- Dates still can't be changed from the app once a quest is scheduled (ADR 0011). The rules allow it,
  and the same form could do it.
- An admin who schedules on mainnet doesn't open the delegates' votes once the enforcer's only admin is
  the Safe. The Safe has to hold the dates too, and that is done outside the app.
- The app no longer asks `planDateSchedule` for the admins holding later dates (`others`, `blockedBy`).
  They stay in it for now, as open pull requests build on its shape and the script that schedules from
  the Safe may need them.
