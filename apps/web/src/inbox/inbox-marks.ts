import { useCallback, useEffect, useSyncExternalStore } from "react";

import { INBOX_DAYS, type InboxLine } from "@intuition-box/core/dao/inbox";
import { INTUITION } from "@intuition-box/core/intuition/network";
import { z } from "zod";

import { browserStore } from "@/lib/browser-store";

/**
 * What someone has read of their inbox (ADR 0179), kept in this browser for
 * each wallet and network. A line is read up to its last news, so the next
 * one makes it unread again.
 */
const MARKS = z.object({
  /** News from before this time, in ms, was never new here. */
  since: z.number(),
  /** The time of the last news read, in ms, by line. */
  read: z.record(z.string(), z.number()),
});

type Marks = z.infer<typeof MARKS>;

const DAY = 86_400_000;
/** On a first visit, what happened in the last week is new. */
const NEW_AT_FIRST = 7 * DAY;

export const marksKey = (wallet: string) =>
  `quest:inbox:${INTUITION.key}:${wallet.toLowerCase()}`;

const listeners = new Set<() => void>();
/** The marks as this page knows them, the only copy where the browser refuses storage. */
const known = new Map<string, Marks>();

/** None until this wallet's inbox was first opened here. */
function marksOf(key: string): Marks | null {
  const here = known.get(key);
  if (here) return here;
  try {
    const stored = MARKS.safeParse(
      JSON.parse(browserStore()?.getItem(key) ?? "null"),
    );
    if (!stored.success) return null;
    known.set(key, stored.data);
    return stored.data;
  } catch {
    return null;
  }
}

function write(key: string, marks: Marks) {
  known.set(key, marks);
  try {
    browserStore()?.setItem(key, JSON.stringify(marks));
  } catch {
    // a full or refused storage: what is read stays read on this page only
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // read in another tab: read here
  const onStorage = (e: StorageEvent) => {
    if (e.key === null) known.clear();
    else if (!known.delete(e.key)) return;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

type Dated = Pick<InboxLine, "id" | "at">;

/** What `wallet` has read of its inbox, and a way to mark lines as read. */
export function useInboxMarks(wallet: string | undefined): {
  isUnread: (line: Dated) => boolean;
  markRead: (lines: readonly Dated[]) => void;
} {
  const key = wallet ? marksKey(wallet) : null;
  const marks = useSyncExternalStore(
    subscribe,
    () => (key ? marksOf(key) : null),
    () => null,
  );
  useEffect(() => {
    if (key && !marksOf(key))
      write(key, { since: Date.now() - NEW_AT_FIRST, read: {} });
  }, [key]);

  const isUnread = useCallback(
    ({ id, at }: Dated) =>
      !!marks && at.getTime() > (marks.read[id] ?? marks.since),
    [marks],
  );
  const markRead = useCallback(
    (lines: readonly Dated[]) => {
      const now = key && marksOf(key);
      if (!now || lines.length === 0) return;
      // a line that left the inbox needs no mark any more
      const oldest = Date.now() - INBOX_DAYS * DAY;
      write(key, {
        ...now,
        read: Object.fromEntries([
          ...Object.entries(now.read).filter(([, at]) => at > oldest),
          ...lines.map(({ id, at }) => [id, at.getTime()]),
        ]),
      });
    },
    [key],
  );
  return { isUnread, markRead };
}
