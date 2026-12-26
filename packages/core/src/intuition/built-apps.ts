import { z } from "zod";

import type { GraphqlRequest } from "../quests/schedule";

/** What someone builds on Intuition, as the graph has it, `(app, has tag, Built on Intuition)`. */
export interface BuiltApp {
  /** Its atom, by its term ID. */
  id: string;
  name: string;
  description: string;
  url?: string;
  /** Its picture, when the indexer has looked at it and found it safe to show. */
  image?: string;
  /** What is staked on the claim, in wei. */
  staked: bigint;
  /** How many accounts back it. */
  backers: number;
}

const BUILT_APPS = /* GraphQL */ `
  query BuiltApps($curveId: numeric!, $limit: Int!) {
    triples(
      where: {
        predicate: { label: { _eq: "has tag" } }
        object: { label: { _eq: "Built on Intuition" } }
        subject: { type: { _neq: "Account" } }
      }
      order_by: { term: { total_market_cap: desc_nulls_last } }
      limit: $limit
    ) {
      subject {
        term_id
        label
        image
        cached_image {
          safe
        }
        value {
          thing {
            url
            description
          }
        }
      }
      term {
        total_market_cap
        vaults(where: { curve_id: { _eq: $curveId } }) {
          position_count
        }
      }
    }
  }
`;

const schema = z.object({
  triples: z.array(
    z.object({
      subject: z
        .object({
          term_id: z.string(),
          label: z.string().nullable(),
          image: z.string().nullable(),
          cached_image: z.object({ safe: z.boolean().nullable() }).nullable(),
          value: z
            .object({
              thing: z
                .object({
                  url: z.string().nullable(),
                  description: z.string().nullable(),
                })
                .nullable(),
            })
            .nullable(),
        })
        .nullable(),
      term: z
        .object({
          total_market_cap: z.string().nullable(),
          vaults: z.array(z.object({ position_count: z.number() })),
        })
        .nullable(),
    }),
  ),
});

const isWeb = (url: string | null | undefined): url is string =>
  !!url && /^https:\/\/[^\s]+$/.test(url);

/**
 * The apps built on Intuition, the most backed first. Anyone can write one, so
 * of two with the same name only the most backed is kept: a copy has to be
 * backed more than what it copies.
 */
export async function readBuiltApps(
  gql: GraphqlRequest,
  { curveId, limit }: { curveId: string; limit: number },
): Promise<BuiltApp[]> {
  const { triples } = schema.parse(
    // some are left out below
    await gql(BUILT_APPS, { curveId, limit: limit * 2 }),
  );
  const names = new Set<string>();
  return triples
    .flatMap(({ subject, term }): BuiltApp[] => {
      const name = subject?.label?.trim();
      if (!subject || !name || names.has(name.toLowerCase())) return [];
      names.add(name.toLowerCase());
      const { image, cached_image, value } = subject;
      const url = value?.thing?.url;
      return [
        {
          id: subject.term_id,
          name,
          description: value?.thing?.description?.trim() ?? "",
          ...(isWeb(url) && { url }),
          ...(cached_image?.safe && isWeb(image) && { image }),
          staked: BigInt(term?.total_market_cap ?? 0),
          backers: term?.vaults[0]?.position_count ?? 0,
        },
      ];
    })
    .slice(0, limit);
}
