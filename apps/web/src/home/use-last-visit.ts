import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import { INTUITION } from "@intuition-box/core/intuition/network";
import { z } from "zod";

import { browserStore } from "@/lib/browser-store";

/** What the home counted, by name. */
export type Counts = Readonly<Record<string, number | undefined>>;

const visitSchema = z.object({
  /** When, in ms. */
  at: z.number(),
  counts: z.record(z.string(), z.number()),
});
type Visit = z.infer<typeof visitSchema>;
/** The visit one compares with, and this one, which the next will be compared with. */
const KEPT = z.object({ before: visitSchema.nullable(), now: visitSchema });

/** Coming back within half an hour is the same visit. */
const SAME_VISIT = 30 * 60_000;

function readKept(key: string): z.infer<typeof KEPT> | null {
  try {
    const kept = KEPT.safeParse(
      JSON.parse(browserStore()?.getItem(key) ?? "null"),
    );
    return kept.success ? kept.data : null;
  } catch {
    return null;
  }
}

/** The visit before, by wallet and network, as this page found it: it stays the same while one is here. */
const found = new Map<string, Visit | null>();

function visitBefore(key: string): Visit | null {
  const known = found.get(key);
  if (known !== undefined) return known;
  const kept = readKept(key);
  const isSame = !!kept && Date.now() - kept.now.at < SAME_VISIT;
  const before = kept && (isSame ? kept.before : kept.now);
  found.set(key, before);
  return before;
}

/** Keeps what this visit counted, for the next one. */
function keep(key: string, read: Record<string, number>) {
  const before = visitBefore(key);
  const kept = readKept(key);
  const isSame = !!kept && Date.now() - kept.now.at < SAME_VISIT;
  try {
    browserStore()?.setItem(
      key,
      JSON.stringify({
        before,
        now: {
          at: Date.now(),
          counts: { ...(isSame && kept.now.counts), ...read },
        },
      }),
    );
  } catch {
    // a full or refused storage: the next visit says nothing of this one
  }
}

// it changes with the page, never under it
const subscribe = () => () => {};

/**
 * How much each count changed since the visitor was last here, kept in this
 * browser for each wallet and network. Nothing on a first visit.
 */
export function useLastVisit(
  wallet: string,
  counts: Counts,
): { at: Date; changeOf: (name: string) => number } | null {
  const key = `quest:home:${INTUITION.key}:${wallet.toLowerCase()}`;
  const before = useSyncExternalStore(
    subscribe,
    useCallback(() => visitBefore(key), [key]),
    () => null,
  );
  // rebuilt each render: only what is known is in it, and its content is the key
  const known = JSON.stringify(counts);
  useEffect(() => {
    // `counts` as it was written above
    const read = JSON.parse(known) as Record<string, number>;
    if (Object.keys(read).length === 0) return;
    // what comes in on a tab behind another is seen once one is back on it
    const keepWhatIsSeen = () => {
      if (document.visibilityState === "visible") keep(key, read);
    };
    keepWhatIsSeen();
    document.addEventListener("visibilitychange", keepWhatIsSeen);
    return () =>
      document.removeEventListener("visibilitychange", keepWhatIsSeen);
  }, [key, known]);

  return useMemo(() => {
    if (!before) return null;
    // the same text, read back
    const read = JSON.parse(known) as Record<string, number>;
    return {
      at: new Date(before.at),
      changeOf: (name) =>
        name in read && name in before.counts
          ? read[name] - before.counts[name]
          : 0,
    };
  }, [before, known]);
}
