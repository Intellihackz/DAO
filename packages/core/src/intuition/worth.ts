import { getAddress } from "viem";
import { z } from "zod";

import type { GraphqlRequest } from "../quests/schedule";

/** What someone's stakes come to, everywhere on Intuition. */
export interface Worth {
  /** What they would get back today, in wei, before the fees. */
  assets: bigint;
  /** How many atoms and claims they back. */
  stakes: number;
}

const WORTH = /* GraphQL */ `
  query Worth($account: String!) {
    positions_with_value_aggregate(
      where: { account_id: { _eq: $account }, shares: { _gt: "0" } }
    ) {
      aggregate {
        count
        sum {
          redeemable_assets
        }
      }
    }
  }
`;

const schema = z.object({
  positions_with_value_aggregate: z.object({
    aggregate: z.object({
      count: z.number(),
      sum: z.object({ redeemable_assets: z.string().nullable() }),
    }),
  }),
});

export async function readWorth(
  gql: GraphqlRequest,
  account: string,
): Promise<Worth> {
  const { aggregate } = schema.parse(
    // the indexer keys accounts by checksummed address
    await gql(WORTH, { account: getAddress(account) }),
  ).positions_with_value_aggregate;
  return {
    assets: BigInt(aggregate.sum.redeemable_assets ?? 0),
    stakes: aggregate.count,
  };
}
