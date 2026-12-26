import { useId, type ReactNode } from "react";
import { Link } from "react-router";

import type { GetTriplesWithPositionsData } from "@intuition-box/core/intuition/queries";

import { useIsPeek } from "@/components/peek-context";

import { StakeDistribution } from "./stake-distribution";

export interface StakeOnOneProps {
  title: string;
  /** What FOR and AGAINST say of it. */
  intro: string;
  /** The item's claim, and only it. */
  claims?: GetTriplesWithPositionsData;
  isLoading: boolean;
  /** What to say when there is no claim. */
  missing: ReactNode;
  /** The others to weigh it against. */
  compare: { href: string; label: string };
  userAddress?: string;
}

/** Stake on one item's claim, on its own page: FOR to back it, AGAINST to push back. */
export function StakeOnOne({
  title,
  intro,
  claims,
  isLoading,
  missing,
  compare,
  userAddress,
}: StakeOnOneProps) {
  const titleId = useId();
  const isPeek = useIsPeek();
  return (
    <section
      aria-labelledby={titleId}
      className="rounded-lg border border-edge bg-surface p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-xl font-semibold text-contrast">
            {title}
          </h2>
          <p className="mt-1 max-w-prose text-base leading-relaxed text-muted">
            {intro}
          </p>
        </div>
        {/* in the peek the others are beside it */}
        {!isPeek && (
          <Link
            to={compare.href}
            className="text-sm text-primary hover:text-primary/80"
          >
            {compare.label} →
          </Link>
        )}
      </div>
      <div className="mt-4">
        {isLoading ? (
          <p className="py-6 text-muted">Loading…</p>
        ) : claims?.triples.length ? (
          <StakeDistribution
            isSingle
            triplesData={claims}
            userAddress={userAddress}
          />
        ) : (
          <div className="py-6 text-muted">{missing}</div>
        )}
      </div>
    </section>
  );
}
