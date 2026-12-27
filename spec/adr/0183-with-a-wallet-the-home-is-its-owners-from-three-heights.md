# 0183. With a wallet, the home is its owner's, from three heights

**Status:** Proposed (Claude, 2026-12-26). Saulo asked for it, saw a prototype with his own data, and said to build it.
**Date:** 2026-12-26
**Extends:** 0179 (the inbox), 0034 (the banner to the onboarding)
**Details:** [the plan](../plan/home.md), `apps/web/src/home/`, `packages/core/src/community/`,
`packages/core/src/intuition/pulse.ts`

## Context

The home was the same for everyone, a card per area with one figure. A member who came back every week read what the
DAO is, again, and had to go and look whether something needed them. Saulo asked for a personal home with everything
related to the app, its people, its partners, the network and the news, seen from above.

## Decision

- **A visitor keeps the home there was.** With a wallet connected the page is its owner's.
- **Everything is ordered by how far one looks from**, You, The DAO and Intuition, and not by kind of data. What the DAO
  needs from them comes first, as the lines of their inbox.
- **The first height has no title to see.** The page greets its owner right above it, so their name is its title, and
  the tiles start level with the map (Saulo, 2026-12-26). A screen reader still finds "You", the word on the map's
  button.
- **A map shows the same three heights.** Whoever was in the middle takes a place among others one height up. It is
  still at rest, and draws no line until one points at something, since every line at once would be a web. Then it
  draws one claim, with its three parts.
- **Nothing needs a key, and no other site learns who visits.** The browser reads the indexer of the visitor's network.
  The server reads the community's calendar, GitHub, Discord and the blog, once for everyone, and keeps the last good
  answer. The picture of an app is the copy the indexer checked, from the IPFS gateway the quests' pictures come from,
  and not from the site it was taken from, which would see each visitor and could change it since.
- **What can't be read says so, in its own tile, and is never taken for nothing.** It is not a vote nobody cast, nor a
  member who left, and it isn't counted for the next visit to compare with.
- **What comes late costs its own tile.** The page is sent at once, and the treasury and the community after it. React
  Router turns an answer that takes 5 seconds into an error of the whole page, so the server stops waiting a little
  before. The read goes on, and the next page has it.
- **Among the apps, the DAO is known by its ID.** Anyone can write an app under its name and stake on it, so no other app
  with that name is shown, and none has its mark.
- **What changed since the last visit is kept in the browser**, by wallet and network, as the inbox's marks are.
- **The home has no news of its own.** Its lines are the inbox's, read in either place.

## Alternatives considered

- **A grid of tiles one arranges.** It asks for work before it gives anything, and everything on it weighs the same.
  Hiding a tile can come later.
- **One sentence before all else**, what the DAO needs from them now, with the buttons that answer it. It was built
  first. Saulo took it out once he used the page (2026-12-26), since the inbox says the same right under it and the
  sidebar leads to both places.
- **Three tabs.** What isn't on the first one isn't seen. One page shows all of it, and the buttons go to its parts.
- **A map of every link.** It is a web nobody reads.
- **A feed of posts from X.** X gives nothing without paying. The plan has another way, links that members pick with
  their stakes.

## Consequences

- The home asks the indexer for about 30 things as it opens, and the indexer answers a browser 75 times a minute. What
  it refuses is asked again by itself (ADR 0184).
- Testnet has no app and no price to show, so its last height is the emptier one.
- A new thing goes to the height it belongs to, never to the top, which greets and says what is new.
