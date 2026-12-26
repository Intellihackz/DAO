/** An article of Intuition's blog, from the feed Medium gives it (RSS 2.0). */
export interface Article {
  id: string;
  title: string;
  url: string;
  /** When it came out, ISO 8601 in UTC. */
  at: string;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

/** Text out of the feed, its marks for characters read. */
const textOf = (xml: string) =>
  xml
    .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex: string, code: string) =>
      String.fromCodePoint(parseInt(code, hex ? 16 : 10)),
    )
    .replace(/&(\w+);/g, (mark, name: string) => ENTITIES[name] ?? mark)
    .trim();

/** The articles of a feed, the latest first. One that has no title, no address or no date is left out. */
export function articlesOf(feed: string): Article[] {
  return [...feed.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .flatMap(([, item]): Article[] => {
      const field = (name: string) =>
        textOf(
          new RegExp(`<${name}(?: [^>]*)?>([\\s\\S]*?)</${name}>`).exec(
            item,
          )?.[1] ?? "",
        );
      const title = field("title");
      const at = new Date(field("pubDate"));
      // Medium adds where the reader came from
      const [url] = field("link").split("?");
      if (!title || !url.startsWith("https://") || Number.isNaN(at.getTime()))
        return [];
      return [{ id: field("guid") || url, title, url, at: at.toISOString() }];
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}
