import { SITE_NAME } from "@/lib/page-meta";

import { useIsPeek } from "./peek-context";

export interface PageTitleProps {
  /** The item's name, or what it is while it is read, "Quest". */
  name: string;
}

/**
 * The browser tab's title on an item's page, which only the page knows: its
 * route leaves the title out (`itemMeta`), and React puts this one in the
 * document's head. In the peek the tab keeps its view's.
 */
export function PageTitle({ name }: PageTitleProps) {
  if (useIsPeek()) return null;
  return <title>{`${name} · ${SITE_NAME}`}</title>;
}
