import { z } from "zod";

import type { GraphqlRequest } from "../quests/schedule";

/**
 * How Intuition as a whole is doing: what the network holds, how much people
 * stake on it by day, and the price of TRUST, as its public indexer has them.
 */

/** Days of stakes counted, today's included. */
export const PULSE_DAYS = 14;
/** The indexer keeps a price every twelve hours. */
const PRICES = 2 * 90;
const DAY = 24 * 60 * 60 * 1000;

export interface PulseDay {
  /** Its date in UTC, "2026-12-26". */
  day: string;
  /** Stakes placed or taken back. */
  stakes: number;
}

export interface PricePoint {
  /** ISO 8601 in UTC. */
  at: string;
  usd: number;
}

export interface Pulse {
  accounts: number;
  atoms: number;
  claims: number;
  /** What MultiVault holds, in wei. */
  staked: bigint;
  /** The oldest first. The last one is today, which isn't over. */
  days: PulseDay[];
  /** Accounts that staked in the last 24 hours. */
  active: number;
  /** The oldest first. */
  prices: PricePoint[];
}

const count = z.object({ aggregate: z.object({ count: z.number() }) });
const pulseSchema = z
  .object({
    stats: z
      .array(
        z.object({
          total_accounts: z.number(),
          total_atoms: z.number(),
          total_triples: z.number(),
          contract_balance: z.string(),
        }),
      )
      .length(1),
    active: count,
    season2_trust_price_snapshots: z.array(
      z.object({ snapshot_at: z.string(), price_usd: z.coerce.number() }),
    ),
  })
  .catchall(z.unknown());

const midnight = (at: Date) =>
  Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());

/** Each day counted, from its midnight to the next one's. */
const daysUntil = (now: Date) =>
  Array.from({ length: PULSE_DAYS }, (_, i) => {
    const from = midnight(now) - (PULSE_DAYS - 1 - i) * DAY;
    return {
      key: `day${i}`,
      day: new Date(from).toISOString().slice(0, 10),
      from: new Date(from).toISOString(),
      to: new Date(from + DAY).toISOString(),
    };
  });

/** Everything in one request: the indexer answers in about a second. */
const pulseQuery = (now: Date) => /* GraphQL */ `
  query Pulse {
    stats {
      total_accounts
      total_atoms
      total_triples
      contract_balance
    }
    active: signals_aggregate(
      where: { created_at: { _gte: "${new Date(now.getTime() - DAY).toISOString()}" } }
    ) {
      aggregate {
        count(columns: account_id, distinct: true)
      }
    }
    season2_trust_price_snapshots(
      order_by: { snapshot_at: desc }
      limit: ${PRICES}
    ) {
      snapshot_at
      price_usd
    }
    ${daysUntil(now)
      .map(
        ({ key, from, to }) => `
    ${key}: signals_aggregate(
      where: { created_at: { _gte: "${from}", _lt: "${to}" } }
    ) {
      aggregate {
        count
      }
    }`,
      )
      .join("")}
  }
`;

export async function readPulse(
  gql: GraphqlRequest,
  now: Date,
): Promise<Pulse> {
  const answer = pulseSchema.parse(await gql(pulseQuery(now), {}));
  const [stats] = answer.stats;
  return {
    accounts: stats.total_accounts,
    atoms: stats.total_atoms,
    claims: stats.total_triples,
    staked: BigInt(stats.contract_balance),
    active: answer.active.aggregate.count,
    days: daysUntil(now).map(({ key, day }) => ({
      day,
      stakes: count.parse(answer[key]).aggregate.count,
    })),
    prices: answer.season2_trust_price_snapshots
      .map(({ snapshot_at, price_usd }) => ({
        at: snapshot_at,
        usd: price_usd,
      }))
      .reverse(),
  };
}
