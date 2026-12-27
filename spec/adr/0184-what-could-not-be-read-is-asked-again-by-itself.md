# 0184. What couldn't be read is asked again by itself

**Status:** Proposed (Claude, 2026-12-27). Saulo's own home showed an inbox that couldn't be read.
**Date:** 2026-12-27
**Extends:** 0183 (the home), 0179 (the inbox)
**Details:** `askAgain` and `readOf` in `apps/web/src/intuition/use-intuition-query.ts`

## Context

Saulo opened his home on mainnet, and the inbox said "It couldn't be read. Refresh the page." Every other tile was
there.

Intuition's indexer answers a browser about 75 times a minute, on both networks, and refuses it for the rest of that
minute. The home asks about 30 things as it opens, so the third time one opens it in a minute, some are refused. The
inbox asked last, so it was the first to go.

A refusal carries no CORS header. The page can't read that it was refused, and sees "Failed to fetch", the same as with
no connection. The app tried four times in seven seconds, all inside the refused minute, and then gave up. It told
people to refresh, which asks for all 30 again.

## Decision

- **A read that failed is asked again by itself**, 20 seconds later, then after 40, then every minute. By the second
  time a refused minute is over. Nothing is asked while the page isn't on the screen.
- **It is quiet.** What the page says meanwhile stays until the answer comes. A skeleton would come and go, and what
  stands in for the read would go with it, such as the current stakes for the vote at a quest's close.
- **Half an answer is asked for again too.** What others say of someone is read on both networks. When one of them
  fails, the other's is shown, and both are asked again in a minute, since it counts too few people.
- **The page says that it keeps trying**, and no longer asks people to refresh. It still does where only that reads
  again: what the server reads, such as the treasury, and the accounts of a delegation.
- **The inbox is read at once on the home**, as on its own page, since both start with it.
- **The rule is where the indexer is read**, in `useIntuitionQuery` and in the few reads beside it. It is not a default
  of the whole app. Some reads take a failure for final and go on without it, and a transaction may wait on one of the
  delegation's.

## Alternatives considered

- **Trying longer before giving up.** One would look at a skeleton for a minute, and then be told to refresh all the
  same.
- **Counting the requests, to stay under 75.** A page counts its own alone. Loading it again starts from nothing, and
  another tab shares the same 75.
- **Waiting twice as long each time.** It would spare an indexer that is down for long. But a page asks again when one
  comes back to its window too, and each of those that failed would double the wait, so parts of it would stay empty
  well after the indexer answers again.
- **Asking for less.** The home could read all its names at once, and all its claims. It is worth doing, and moves the
  limit further without taking it away.

## Consequences

- What was refused fills in within a minute of the indexer answering again, with nothing to do.
- An indexer that is down is asked every minute, by each page on a screen, for what that page couldn't read.
- A new read of the indexer goes through `useIntuitionQuery`, or takes `askAgain` and `readOf` as the home's do.
