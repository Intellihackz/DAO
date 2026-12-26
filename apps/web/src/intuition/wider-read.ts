import type { QueryClient, QueryKey } from "@tanstack/react-query";

export interface WiderRead<T> {
  data: T;
  /** When it was read, in ms. */
  readAt: number;
}

/**
 * The latest read in the cache that asked for all of `ids`, and more, such as
 * a list's when one opens an item from it: what it holds of them shows at
 * once, and is not asked for again while it is fresh. `kind` starts the key of
 * such reads, which name their IDs in it.
 */
export function widerRead<T>(
  queryClient: QueryClient,
  kind: QueryKey,
  ids: readonly string[],
): WiderRead<T> | undefined {
  if (ids.length === 0) return undefined;
  const names = (part: unknown, id: string) =>
    (typeof part === "string" || Array.isArray(part)) && part.includes(id);
  return queryClient
    .getQueryCache()
    .findAll({ queryKey: kind })
    .filter(({ queryKey }) =>
      ids.every((id) => queryKey.some((part) => names(part, id))),
    )
    .flatMap(({ state }) =>
      state.data === undefined
        ? []
        : // the reads of one kind hold one shape, which only their hook knows
          [{ data: state.data as T, readAt: state.dataUpdatedAt }],
    )
    .reduce<WiderRead<T> | undefined>(
      (latest, read) =>
        latest && latest.readAt >= read.readAt ? latest : read,
      undefined,
    );
}
