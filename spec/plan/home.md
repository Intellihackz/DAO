# The home of someone with a wallet

Status: plan, first version built (Claude, 2026-12-26). Saulo saw the prototype and said to build it.
Related: [ADR 0179](../adr/0179-the-inbox-is-one-line-per-item-and-what-is-read-stays-in-the-browser.md) (the inbox),
[ADR 0183](../adr/0183-with-a-wallet-the-home-is-its-owners-from-three-heights.md) (the decision), D5 and D22 of [dao-app.md](dao-app.md)
(the home there was).

## What was asked

A personal home once a wallet is connected, with everything related to the app, a bird's eye view of the network, the
app, its people, partners, connections, news and social media (Saulo, 2026-12-26).

## The idea

A page with everything on it is a wall. This one has an order, how far one looks from.

| Height | Answers | Holds |
|---|---|---|
| You | What needs me, and where do I stand? | the inbox's last lines, what you back and what it is worth, what others say of you, your delegates and the voices you carry, what your people did lately |
| The DAO | What do we decide, and who are we? | the week's quest, the members, the treasury, the values, the last activity |
| Intuition | What goes on around us? | stakes by day, the price of TRUST, the apps built on Intuition, the community's calendar, what was merged, Discord, the blog |

Three things make it more than a list of tiles.

1. **It speaks first.** The top of the page is one sentence in large type, the brief, with the one button that answers
   it. "Give actionable feedback closes in 29 hours and you haven't voted. No member has voted yet, so yours would be
   the first." Its rules are plain functions (`packages/core/src/dao/brief.ts`), so the Discord bot can say the same.
2. **The sky.** Beside the page, a map shows who and what is around one at each height. Going up, all of one's people
   sink into one's own face, which takes its seat among the members. Then the whole DAO becomes one of the apps around
   Intuition. It follows the page as one reads down. Nothing moves at rest and no line is drawn, since every line at
   once is a web. Pointing at someone draws the one claim that puts them there, with its three parts.
3. **It remembers.** "Since Wednesday, 3 new entries and 2 new values." What was counted at the last visit stays in this
   browser, as what was read of the inbox does.

## Where everything comes from

Nothing needs a key, and no other site learns who visits. The browser asks Intuition's indexer. The server asks the
rest once for everyone and keeps it in memory, as it does for the treasury. A place that is down leaves its own tile
out.

| What | From | Kept for |
|---|---|---|
| Accounts, atoms, claims, stakes by day, the price of TRUST | the indexer, one request, about a second | 5 minutes |
| Apps built on Intuition | `(app, has tag, Built on Intuition)`, by stake, with the copy of their picture the indexer checked, on IPFS | 5 minutes |
| Who vouches for you | Atlas's claims, as on a person's page | 5 minutes |
| What your people staked on | the indexer, by their addresses | 5 minutes |
| Calls and events | the community's public Google calendar | 30 minutes |
| What was merged | GitHub's search across `intuition-box` | 10 minutes |
| Discord's counts | the invitation's public answer | 5 minutes |
| Articles | Medium's feed | 1 hour |

X gives nothing without paying, and the forum's last posts are spam. That decides the next section.

## The home and the inbox

They don't compete. The inbox tells what happened to what is yours, line by line, and is emptied by reading. The home
says where everything stands, and has no news of its own. Its inbox tile is the same lines, read in either place.

## Next

1. **News that members pick.** A link someone shares becomes a claim, `(link, is news for, intuition.box)`, and stakes
   rank it. A post on X, a video and an article come in the same way, with no key and nobody to moderate it, since
   spam costs TRUST. It is one more kind in `DAO_CLAIMS` and in the composer, with a page and a view like the values.
   It writes a new predicate on mainnet, so it is the team's to agree on.
2. **Arrange it.** Hide a tile or move it, kept in the browser.
3. **Peek from the home**, as from a list (ADR 0173).

## To confirm

- The three heights, and their names.
- Whether amounts in dollars belong on it.
- Which apps count as partners. Today it is whoever is tagged Built on Intuition and backed the most.
- Testnet has no app and no price, so its last height is thin until the app opens on mainnet, which waits for the team.
