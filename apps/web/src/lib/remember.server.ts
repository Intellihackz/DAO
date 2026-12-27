/**
 * What the server reads from somewhere else, once for every visitor: kept in
 * memory, and served as it was when that place is down.
 */

/** After a failed read, how long before asking again: a source that is down is not hammered. */
const RETRY_MS = 60_000;

interface Slot<T> {
  data?: T;
  /** Whether the last read failed. */
  isStale: boolean;
  /** No new read before this time. */
  freshUntil: number;
  pending?: Promise<void>;
}

export interface Remembered<T> {
  /** The last good answer, however old. `undefined` when there never was one. */
  data: T | undefined;
  /** Whether the last read failed, so `data` is older than it should be. */
  isStale: boolean;
}

const slots = new Map<string, Slot<unknown>>();

/**
 * `read`'s answer, kept in memory for `ttlMs`. When a read fails the last
 * good answer is served, and the next read waits `RETRY_MS`. Visitors who
 * arrive during a read share it.
 */
export async function remember<T>(
  key: string,
  ttlMs: number,
  read: () => Promise<T>,
): Promise<Remembered<T>> {
  // the map holds every slot as unknown: each key is only ever read as its own T
  const slot = (slots.get(key) ?? { isStale: false, freshUntil: 0 }) as Slot<T>;
  slots.set(key, slot);
  if (Date.now() >= slot.freshUntil) {
    slot.pending ??= read()
      .then((data) => {
        slot.data = data;
        slot.isStale = false;
        slot.freshUntil = Date.now() + ttlMs;
      })
      .catch((error: unknown) => {
        console.error(`Reading ${key} failed`, error);
        slot.isStale = true;
        slot.freshUntil = Date.now() + RETRY_MS;
      })
      .finally(() => {
        slot.pending = undefined;
      });
    await slot.pending;
  }
  return { data: slot.data, isStale: slot.isStale };
}
