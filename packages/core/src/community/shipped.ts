import { z } from "zod";

/** A change someone made to one of the community's apps, once it is in. */
export interface Shipped {
  id: string;
  title: string;
  url: string;
  /** The repository's name, "DAO". */
  app: string;
  /** Who made it, by their GitHub name. */
  by: string;
  /** When it went in, ISO 8601 in UTC. */
  at: string;
}

const searchSchema = z.object({
  items: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      html_url: z.string().url(),
      repository_url: z.string(),
      user: z.object({ login: z.string() }).nullable(),
      pull_request: z.object({ merged_at: z.string().nullable() }).optional(),
    }),
  ),
});

/** What GitHub's search says was merged across an organization, the latest first. */
export function shippedOf(answer: unknown): Shipped[] {
  return searchSchema
    .parse(answer)
    .items.flatMap(({ user, pull_request, ...change }): Shipped[] => {
      const at = pull_request?.merged_at;
      if (!at || !user) return [];
      return [
        {
          id: String(change.id),
          // the decisions a change names are for who builds it
          title: change.title.replace(/\s*\(ADRs? [^)]*\)$/, ""),
          url: change.html_url,
          app: change.repository_url.split("/").at(-1) ?? "",
          by: user.login,
          at,
        },
      ];
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}
