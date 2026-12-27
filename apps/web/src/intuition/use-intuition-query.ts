import { useEffect } from "react";

import {
  gqlRequest,
  gqlSubscribe,
  toLiveSubscriptions,
} from "@intuition-box/core/intuition/graphql";
import { INTUITION } from "@intuition-box/core/intuition/network";
import { positionsAddress } from "@intuition-box/core/intuition/queries";
import {
  hashKey,
  useQuery,
  useQueryClient,
  type Query,
  type QueryKey,
  type QueryState,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";

/** How the key of an indexer read starts, to find in the cache what others have read. */
export const intuitionKey = (...key: QueryKey): QueryKey => [
  "intuition",
  INTUITION.key,
  ...key,
];

/** Whether a part of the page besides the one that asks reads it too, and so keeps it live. */
const isKeptLive = ({ observers }: Pick<Query, "observers">) =>
  // one that waits, as the command menu does while it is closed, keeps nothing live
  observers.filter(({ options }) => options.enabled !== false).length > 1;

/** Whose holdings a read has in it: the zero address holds none, for a visitor. */
const NOBODY = positionsAddress();
const holderIn = (queryKey: QueryKey) =>
  // `intuitionKey` ends with the variables
  (queryKey.at(-1) as { address?: string } | undefined)?.address;

/** Whether a read is another account's, whose holdings are never shown as this one's. */
export const isForAnother = (
  last: Pick<Query, "queryKey"> | undefined,
  address: string,
) => !!last && ![address, NOBODY].includes(holderIn(last.queryKey) ?? NOBODY);

/** The key of the same read for a visitor, before they connected the wallet it is for. */
const beforeConnecting = (queryKey: QueryKey) =>
  hashKey([
    ...queryKey.slice(0, -1),
    { ...(queryKey.at(-1) as object | undefined), address: NOBODY },
  ]);

/**
 * How much longer a read that failed waits each time to be asked again, and the
 * longest it does. The indexer refuses a browser that asked too much until the
 * minute is over, which it is by the second time.
 */
const WAIT = 20_000;
const LONGEST_WAIT = 60_000;

/**
 * When a read is asked again by itself (ADR 0184): 20 seconds after it failed,
 * then 40, then every minute. One that answered is asked again every `every`
 * ms, or never.
 */
export const askAgain =
  (every: number | false = false) =>
  ({ state }: { state: Pick<QueryState, "status" | "errorUpdateCount"> }) =>
    state.status === "error"
      ? Math.min(WAIT * state.errorUpdateCount, LONGEST_WAIT)
      : every;

/** Stands for the error of a read that is asked again: the library drops it as it starts over. */
const ASKED_AGAIN = new Error("It couldn't be read, and is asked again");

/** What a part of the page needs to know of a read. */
export interface IntuitionRead<TData> {
  data: TData | undefined;
  /** It is read for the first time, or waits for a connection to be. */
  isLoading: boolean;
  /**
   * Why there is nothing to show, until there is: it stays while the read is asked
   * again, so the page doesn't start over with it. Data read again in vain stays as
   * it was, with no error, so what someone is doing with it, a vote being set, isn't
   * taken away.
   */
  error: Error | null;
}

/** What a part of the page needs to know of a query. */
export const readOf = <TData>({
  data,
  isPending,
  fetchStatus,
  isLoadingError,
  error,
  errorUpdateCount,
}: UseQueryResult<TData, Error>): IntuitionRead<TData> => {
  const isAskedAgain = isPending && errorUpdateCount > 0;
  return {
    data,
    // one that is off is idle; with no connection it is paused, and has read nothing yet
    isLoading: isPending && fetchStatus !== "idle" && !isAskedAgain,
    error: isLoadingError ? error : isAskedAgain ? ASKED_AGAIN : null,
  };
};

/**
 * react-query wrapper around gqlRequest. What fails is asked again by itself.
 * `live`: after the first load, keep the data current with GraphQL
 * subscriptions (browser only), so changes made by anyone show up. Another
 * part of the page that needs it then has it, and doesn't ask again.
 * `isOwn`: what the visitor's wallet holds is in it, and a stake is planned
 * from that. It is read again for each part that needs it, since a live
 * update can be lost. What they saw before they connected it stays until then,
 * and with it the vote they were setting.
 */
export function useIntuitionQuery<TData, TVars = Record<string, unknown>>(
  key: QueryKey,
  query: string,
  variables?: TVars,
  options?: Omit<UseQueryOptions<TData, Error>, "queryKey" | "queryFn"> & {
    live?: boolean;
    isOwn?: boolean;
  },
): IntuitionRead<TData> {
  const { live, isOwn, ...queryOptions } = options ?? {};
  const queryKey = intuitionKey(...key, variables);
  const queryClient = useQueryClient();
  const enabled = queryOptions.enabled ?? true;
  const keyHash = JSON.stringify(queryKey);

  useEffect(() => {
    if (!live || !enabled || typeof window === "undefined") return;
    const parts = toLiveSubscriptions(
      query,
      (variables ?? {}) as Record<string, unknown>,
    );
    const stops = parts.map((part) =>
      gqlSubscribe<Partial<TData>>(part.query, part.variables, {
        next: (data) =>
          queryClient.setQueryData<TData>(
            queryKey,
            // only patch a full first load: before it, a partial result
            // (e.g. just the count) would break readers expecting every field
            (prev) =>
              prev === undefined ? prev : ({ ...prev, ...data } as TData),
          ),
        error: (e) => console.warn("[intuition] live update failed", e),
      }),
    );
    return () => stops.forEach((stop) => stop());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, enabled, keyHash, query]);

  const answer = useQuery<TData, Error>({
    queryKey,
    queryFn: () => gqlRequest<TData, TVars>(query, variables),
    refetchOnMount: (read) => !live || !!isOwn || !isKeptLive(read),
    // for `readHeldAgain` to find it
    meta: { isOwn: !!isOwn },
    placeholderData: (seen, last) =>
      last?.queryHash === beforeConnecting(queryKey) ? seen : undefined,
    refetchInterval: askAgain(),
    ...queryOptions,
  });
  return readOf(answer);
}
