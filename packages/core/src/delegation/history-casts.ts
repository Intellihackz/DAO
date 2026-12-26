/**
 * The History's blocks and chips (ADR 0024), the blocks also in the Activity
 * feeds (ADR 0025). A delegated cast, the delegated votes (ADR 0020) of one
 * transaction, reads as one block. So does what an account did itself to
 * several items in one transaction, a vote over a quest's entries or values
 * proposed together (ADR 0170). The History's chips filter that one list by
 * the wallet's role.
 */

export type HistoryAccount = {
  id: string;
  label: string;
  image: string | null;
};

/** The part of a feed event this module reads. */
export type HistoryEvent = {
  id: string;
  /** what was done: `flipped` moved a stake to the item's other side */
  kind: string;
  item: { kind: string };
  txHash: string;
  at: Date;
  /** a deposit a delegate cast from the owner's voting account; `account` is the owner (ADR 0020). False for the owner's own vote through its DA (ADR 0033) */
  delegated: boolean;
  account: HistoryAccount;
  amount: bigint;
  /** the quest of an entry; null for everything else members decide */
  quest: { id: string; label: string } | null;
};

/** One delegated cast: every delegated vote of one transaction. */
export type HistoryCast<E extends HistoryEvent> = {
  kind: "cast";
  id: string;
  txHash: string;
  at: Date;
  /** the wallet behind the DA that redeemed the transaction (the DA itself when no candidate owns it), or null when unread */
  delegate: string | null;
  /** each owner wallet once, in the order they first appear: one voice each */
  owners: HistoryAccount[];
  quests: Array<{ id: string; label: string }>;
  /** the sum of the votes' amounts, in wei */
  total: bigint;
  /** the detail, grouped by owner */
  votes: E[];
};

/** What an account did itself to several items of a kind in one transaction. */
export type HistoryBatch<E extends HistoryEvent> = {
  kind: "batch";
  id: string;
  /** two or more, in the feed's order */
  events: E[];
  /** the sum of their amounts, in wei */
  total: bigint;
};

export type HistoryItem<E extends HistoryEvent> =
  | { kind: "event"; event: E }
  | HistoryBatch<E>
  | HistoryCast<E>;

export type HistoryFilter = "all" | "mine" | "for-others" | "for-me";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * What makes one action of several events: the same transaction and account,
 * doing the same thing to the same kind of item, in the same quest. A flip
 * is a vote like the others it was sent with.
 */
const actionOf = (event: HistoryEvent): string =>
  [
    event.txHash.toLowerCase(),
    event.account.id.toLowerCase(),
    event.kind === "flipped" ? "voted" : event.kind,
    event.item.kind,
    event.quest?.id,
  ].join(":");

/**
 * Folds each transaction's delegated votes into one block, and what an
 * account did itself to several items into another, each placed where its
 * newest event was; `events` is newest first. The delegate is `castBy`'s,
 * keyed by lowercase hash (the wallet behind the redeeming DA,
 * `delegated-votes.ts` `castByOf`), else the wallet when the transaction is
 * one its DAs redeemed (ADR 0023), else unknown.
 */
export function groupHistory<E extends HistoryEvent>(
  events: readonly E[],
  {
    castBy,
    wallet,
    redeemedTxs,
  }: {
    castBy: Readonly<Record<string, string>>;
    wallet: string | null;
    redeemedTxs: readonly string[];
  },
): HistoryItem<E>[] {
  const redeemed = new Set(redeemedTxs.map((h) => h.toLowerCase()));
  const casts = new Map<string, HistoryCast<E>>();
  const batches = new Map<string, HistoryBatch<E>>();
  const items: Array<HistoryBatch<E> | HistoryCast<E>> = [];

  for (const event of events) {
    if (!event.delegated) {
      const action = actionOf(event);
      let batch = batches.get(action);
      if (!batch) {
        batch = { kind: "batch", id: `batch:${action}`, events: [], total: 0n };
        batches.set(action, batch);
        items.push(batch);
      }
      batch.events.push(event);
      batch.total += event.amount;
      continue;
    }
    const tx = event.txHash.toLowerCase();
    let block = casts.get(tx);
    if (!block) {
      block = {
        kind: "cast",
        id: `cast:${tx}`,
        txHash: event.txHash,
        at: event.at,
        delegate: castBy[tx] ?? (wallet && redeemed.has(tx) ? wallet : null),
        owners: [],
        quests: [],
        total: 0n,
        votes: [],
      };
      casts.set(tx, block);
      items.push(block);
    }
    if (!block.owners.some((o) => same(o.id, event.account.id)))
      block.owners.push(event.account);
    const { quest } = event;
    if (quest && !block.quests.some((q) => q.id === quest.id))
      block.quests.push(quest);
    block.total += event.amount;
    block.votes.push(event);
  }

  for (const block of casts.values()) {
    const rank = (e: E) =>
      block.owners.findIndex((o) => same(o.id, e.account.id));
    // Array.prototype.sort is stable: each owner's votes keep the feed's order
    block.votes.sort((a, b) => rank(a) - rank(b));
  }
  // an event alone in its transaction is a line of its own
  return items.map((item) =>
    item.kind === "batch" && item.events.length === 1
      ? { kind: "event", event: item.events[0] }
      : item,
  );
}

/**
 * The rows one chip keeps. Mine: the wallet's personal rows, one event or
 * several of one transaction. Cast for others: the blocks it sent as a
 * delegate. Cast for me: the blocks in which it is an owner. A block can
 * match both role chips.
 */
export function filterHistory<E extends HistoryEvent>(
  items: readonly HistoryItem<E>[],
  filter: HistoryFilter,
  wallet: string,
): HistoryItem<E>[] {
  switch (filter) {
    case "all":
      return [...items];
    case "mine":
      return items.filter((i) => i.kind !== "cast");
    case "for-others":
      return items.filter(
        (i) =>
          i.kind === "cast" && i.delegate !== null && same(i.delegate, wallet),
      );
    case "for-me":
      return items.filter(
        (i) => i.kind === "cast" && i.owners.some((o) => same(o.id, wallet)),
      );
  }
}
