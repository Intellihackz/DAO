import { useState } from "react";
import { useSearchParams } from "react-router";

import { useAuth } from "@/lib/use-auth";

import { PERSPECTIVES, type Perspective } from "./ranking";

export const PERSPECTIVE_PARAM = "view";

/**
 * The perspective a vote list is read from. It lives in the URL
 * (?view=members) so it can be linked to. Without one in the URL: `fallback`
 * when given, else the visitor's own vote once they have one, else everyone's.
 * It stays their own when they take out their last stake: everyone's vote in
 * its place would offer to stake again.
 */
export function usePerspective({
  hasVoted,
  fallback,
}: {
  hasVoted: boolean;
  fallback?: Perspective;
}) {
  const { authenticated } = useAuth();
  const [params, setParams] = useSearchParams();
  const [hasHadVote, setHasHadVote] = useState(hasVoted);
  if (hasVoted && !hasHadVote) setHasHadVote(true);
  // your own vote is a perspective once a wallet is connected
  const perspectives = authenticated
    ? PERSPECTIVES
    : PERSPECTIVES.filter((p) => p.value !== "mine");
  const view = params.get(PERSPECTIVE_PARAM);
  const perspective: Perspective =
    view === "members" ||
    view === "global" ||
    (view === "mine" && authenticated)
      ? view
      : (fallback ?? (authenticated && hasHadVote ? "mine" : "global"));
  const setPerspective = (next: Perspective) =>
    setParams(
      (prev) => {
        const updated = new URLSearchParams(prev);
        updated.set(PERSPECTIVE_PARAM, next);
        return updated;
      },
      { replace: true, preventScrollReset: true },
    );
  return { perspective, perspectives, setPerspective };
}
