import { useSyncExternalStore } from "react";

import { z } from "zod";

import { browserStore } from "@/lib/browser-store";

/**
 * The composer's draft (glossary, Draft): what was typed in it and not
 * published, kept in this browser so closing the composer, or the tab, loses
 * nothing. A field is missing until something is typed in it. A quest
 * proposal and an entry share the title and the description, so switching
 * between them keeps both. The other types have fields of their own: a stake
 * typed for one is never offered for another.
 */
const DRAFT = z
  .object({
    /** A quest's or an entry's title. */
    title: z.string(),
    /** What a quest asks for, or an entry's short note. */
    description: z.string(),
    /** A quest's brief, a link. */
    brief: z.string(),
    /** A quest's cover image, a link. */
    cover: z.string(),
    /** Who a nomination names, as typed. */
    account: z.string(),
    /** A nomination's FOR stake, as typed. */
    stake: z.string(),
    /** The quest an entry goes to, its term ID. */
    quest: z.string(),
    /** An entry's work, a link. */
    link: z.string(),
    /** A value, and its FOR stake as typed. */
    valueName: z.string(),
    valueDescription: z.string(),
    valueStake: z.string(),
    /** A budget line, and its FOR stake as typed. */
    lineName: z.string(),
    lineDescription: z.string(),
    lineStake: z.string(),
  })
  .partial();

export type ComposerDraft = z.infer<typeof DRAFT>;
export type DraftField = keyof ComposerDraft;

export const DRAFT_KEY = "quest:composer:draft";

// never changed in place: a new draft is a new object
const EMPTY: ComposerDraft = {};
const listeners = new Set<() => void>();
/** The draft as this page knows it, the only copy where the browser refuses storage. */
let current: ComposerDraft | undefined;

function read(): ComposerDraft {
  try {
    const parsed = DRAFT.safeParse(
      JSON.parse(browserStore()?.getItem(DRAFT_KEY) ?? "{}"),
    );
    return parsed.success ? parsed.data : EMPTY;
  } catch {
    return EMPTY;
  }
}

function snapshot(): ComposerDraft {
  current ??= read();
  return current;
}

function subscribe(listener: () => void) {
  // a composer that opens reads the storage again, which another tab may have changed
  if (listeners.size === 0 && browserStore()) current = undefined;
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== DRAFT_KEY && e.key !== null) return;
    current = undefined;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: ComposerDraft) {
  current = next;
  try {
    const store = browserStore();
    if (Object.keys(next).length === 0) store?.removeItem(DRAFT_KEY);
    else store?.setItem(DRAFT_KEY, JSON.stringify(next));
  } catch {
    // a full or refused storage: the draft lives for this page only
  }
  listeners.forEach((listener) => listener());
}

/** Keeps what was typed in some of the draft's fields. */
export function updateDraft(patch: ComposerDraft): void {
  write({ ...snapshot(), ...patch });
}

/** Forgets some of the draft's fields, once what they made is published. */
export function clearDraft(fields: readonly DraftField[]): void {
  const next = { ...snapshot() };
  for (const field of fields) delete next[field];
  write(next);
}

/** The composer's draft: empty on the server, read from this browser once hydrated. */
export function useComposerDraft(): ComposerDraft {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}
