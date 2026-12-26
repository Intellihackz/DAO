# 0177. The shortcuts are one list, and single keys can be turned off

**Status:** Proposed (Claude, 2026-12-24).
**Date:** 2026-12-24
**Extends:** 0173 (the keys of a view and of its peek)
**Details:** `apps/web/src/components/shortcuts.tsx`, `apps/web/src/lib/single-keys.ts`,
`apps/web/src/components/keys.tsx`, `apps/web/src/components/nav.ts`,
`apps/web/src/components/use-view-keys.ts`

## Context

`C`, ⌘K, `J`, `K` and Space did a lot already, and nothing said so in one place.
[The plan for the command menu](../brainstorm/dao-and-content-types.md) had the rest, as Linear has it.
`G` and a letter go to a page, `/` searches, and `?` lists every shortcut.

A letter that acts by itself isn't for everyone. Voice control types what it hears, and some hands press more
than they mean to. The accessibility guidelines ask for a way to turn such shortcuts off (WCAG 2.1.4, level A).

## Decision

- **`?` lists them all**, by where they work. The command menu has a line for it, for whoever doesn't know the
  key.
- **`G`, then a letter within a second and a half, goes to a page.** Each page has its letter in `nav.ts`, which
  the command menu, the folded sidebar and the list all show.
- **`/` goes to the search of the list on the page**, closing the peek that may be over it. Enter or the down
  arrow goes from there to the first item found. Where there is no list, `/` opens the command menu.
- **One rule decides when a key pressed alone is a shortcut** (`singleKeyOf`). It isn't while typing, with ⌘,
  Ctrl or Alt, or while a dialog, a list or a menu is open over the page. Caps Lock changes nothing.
- **A switch at the end of the list turns the letters and the signs off**, in this browser. What takes ⌘ or
  Ctrl stays, and so do Space, Enter and Escape. A key that is off is dimmed wherever it is shown.
- **A touchscreen shows none of them.**

## Alternatives considered

- **⌘ or Ctrl with every shortcut.** The browser and the system have most of them, ⌘T, ⌘H, ⌘Q and ⌘M among them.
- **One letter for each page.** A single key pressed by accident would leave the page. Two rarely are.
- **Keys one chooses.** The guidelines accept it too. It is more to build, to keep and to explain than a switch.
- **The list in the guide.** A second list would fall behind the app. The guide says to press `?`.

## Consequences

- A new page in the menu takes a letter of its own in `nav.ts`. A test fails when two pages share one, or when
  it is `C`, `J` or `K`.
- A new shortcut goes through `singleKeyOf`, and into the list.
