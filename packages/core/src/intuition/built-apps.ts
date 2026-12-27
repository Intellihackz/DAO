import { z } from "zod";

import { MEMBER_ORGS } from "../quests/constants";
import type { GraphqlRequest } from "../quests/schedule";

/**
 * The DAO as one of the apps, "Intuition Box" on mainnet, by its ID: anyone can
 * write an app under its name, and stake more on it.
 */
export const DAO_APP_ID =
  "0xbc35e0e2300b869802c1d76928417fc4c5446bf2d61a60f774b178c2a6d7b00b";

/** What someone builds on Intuition, as the graph has it, `(app, has tag, Built on Intuition)`. */
export interface BuiltApp {
  /** Its atom, by its term ID. */
  id: string;
  name: string;
  description: string;
  url?: string;
  /**
   * Its picture, `ipfs://`, when the indexer has looked at it and found it safe
   * to show: the copy it looked at, since the site it came from may have
   * changed it, and would learn who looks.
   */
  image?: string;
  /** What is staked on the claim, in wei. */
  staked: bigint;
  /** How many accounts back it. */
  backers: number;
  /** Whether it is the DAO itself. */
  isDao: boolean;
}

const ABOUT = /* GraphQL */ `
  url
  description
`;
const BUILT_APPS = /* GraphQL */ `
  query BuiltApps($limit: Int!) {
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
        cached_image {
          safe
          url
        }
        value {
          thing {
            ${ABOUT}
          }
          organization {
            ${ABOUT}
          }
        }
      }
      term {
        total_market_cap
        positions_aggregate(where: { shares: { _gt: "0" } }) {
          aggregate {
            count(columns: account_id, distinct: true)
          }
        }
      }
    }
  }
`;

const aboutSchema = z
  .object({ url: z.string().nullable(), description: z.string().nullable() })
  .nullish();
const schema = z.object({
  triples: z.array(
    z.object({
      subject: z
        .object({
          term_id: z.string(),
          label: z.string().nullable(),
          cached_image: z
            .object({
              safe: z.boolean().nullable(),
              url: z.string().nullable(),
            })
            .nullable(),
          value: z
            .object({ thing: aboutSchema, organization: aboutSchema })
            .nullable(),
        })
        .nullable(),
      term: z
        .object({
          total_market_cap: z.string().nullable(),
          positions_aggregate: z.object({
            aggregate: z.object({ count: z.number() }),
          }),
        })
        .nullable(),
    }),
  ),
});

const isWeb = (url: string | null | undefined): url is string =>
  !!url && /^https:\/\/[^\s]+$/.test(url);
const isOnIpfs = (url: string | null | undefined): url is string =>
  !!url && /^ipfs:\/\/\w+$/.test(url);

/** A name without what one can change in it and still read the same. One of signs alone is all of it. */
const plainName = (name: string) =>
  name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") || name;
const DAO_NAMES = new Set(MEMBER_ORGS.map((name) => plainName(name)));

/**
 * The apps built on Intuition, the most backed first. Anyone can write one, so
 * of two with the same name only the most backed is kept: a copy has to be
 * backed more than what it copies. Nobody has the DAO's name but the DAO.
 */
export async function readBuiltApps(
  gql: GraphqlRequest,
  limit: number,
): Promise<BuiltApp[]> {
  const { triples } = schema.parse(
    // some are left out below
    await gql(BUILT_APPS, { limit: limit * 2 }),
  );
  const names = new Set<string>();
  return triples
    .flatMap(({ subject, term }): BuiltApp[] => {
      const name = subject?.label?.trim();
      if (!subject || !name) return [];
      const isDao = subject.term_id === DAO_APP_ID;
      const plain = plainName(name);
      if (!isDao && (DAO_NAMES.has(plain) || names.has(plain))) return [];
      names.add(plain);
      const { cached_image, value } = subject;
      const about = value?.thing ?? value?.organization;
      const url = about?.url;
      const image = cached_image?.safe ? cached_image.url : null;
      return [
        {
          id: subject.term_id,
          name,
          description: about?.description?.trim() ?? "",
          ...(isWeb(url) && { url }),
          ...(isOnIpfs(image) && { image }),
          staked: BigInt(term?.total_market_cap ?? 0),
          backers: term?.positions_aggregate.aggregate.count ?? 0,
          isDao,
        },
      ];
    })
    .slice(0, limit);
}
