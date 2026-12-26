import type { GraphqlRequest } from "../quests/schedule";

/**
 * Rows the indexer returns at most in one request, whatever limit it is asked
 * for (seen on both networks, 2026-12-23). It says nothing of what it left out,
 * so a read that needs every row goes page after page.
 */
export const PAGE_SIZE = {
  triples: 250,
  positions: 100,
  signals: 250,
  deposits: 250,
} as const;

/** Pages asked for together at most, so a long list sends the indexer no burst. */
const PAGES_AT_ONCE = 8;

export interface PagedRead<T> {
  /** The rows of a full page, from `PAGE_SIZE`. */
  size: number;
  /** Validates a page and returns its rows. */
  parse: (data: unknown) => T[];
  /** What tells one row from another. */
  keyOf: (row: T) => string;
}

/**
 * Every row a query matches, each once. The query takes `$limit` and
 * `$offset`, and orders its rows by something that doesn't change. One page
 * comes first, then two together, then four, until one comes short: most
 * lists fit in the first, and a long one takes a few round trips.
 */
export async function readAllPages<T>(
  gql: GraphqlRequest,
  query: string,
  variables: Record<string, unknown>,
  { size, parse, keyOf }: PagedRead<T>,
): Promise<T[]> {
  const rows = new Map<string, T>();
  let read = 0;
  for (let together = 1; ; together = Math.min(together * 2, PAGES_AT_ONCE)) {
    const first = read;
    const pages = await Promise.all(
      Array.from({ length: together }, async (_, i) =>
        parse(
          await gql(query, {
            ...variables,
            limit: size,
            offset: (first + i) * size,
          }),
        ),
      ),
    );
    read += together;
    // a row added while paging shifts the rest by one, so one may come twice
    for (const row of pages.flat())
      if (!rows.has(keyOf(row))) rows.set(keyOf(row), row);
    if (pages.some((page) => page.length < size)) return [...rows.values()];
  }
}
