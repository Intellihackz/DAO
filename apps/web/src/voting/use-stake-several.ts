import { useSearchParams } from "react-router";

import type { Stage } from "@intuition-box/core/dao/stage";

import { PERSPECTIVE_PARAM } from "./use-perspective";

const PARAM = "stake";
const SEVERAL = "several";

/** Where a page's view starts: a link that ends with it leads there, whatever is above. */
export const VIEW_ID = "view";

/**
 * Whether the page's address asks to stake on several items of a stage at
 * once, `?stage=proposed&stake=several`, and the addresses that open and
 * close it, the rest of the query kept.
 */
export function useStakeSeveral() {
  const [params] = useSearchParams();
  const openHref = (stage: Stage) => {
    const next = new URLSearchParams(params);
    next.set("stage", stage);
    next.set(PARAM, SEVERAL);
    return `?${next.toString()}#${VIEW_ID}`;
  };
  const closed = new URLSearchParams(params);
  closed.delete(PARAM);
  // the perspective is the sliders' alone
  closed.delete(PERSPECTIVE_PARAM);
  return {
    isOpen: params.get(PARAM) === SEVERAL,
    openHref,
    closeHref: `?${closed.toString()}#${VIEW_ID}`,
  };
}
