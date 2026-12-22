import { Link } from "react-router";

import { buttonVariants } from "@waveso/ui/button";

import { useComposerHref } from "@/components/use-composer-href";
import { ClaimVote } from "@/dao/claim-vote";
import { useDaoClaims } from "@/dao/dao-claims";
import { getUser } from "@/lib/auth.server";
import { pageMeta } from "@/lib/page-meta";

import type { Route } from "./+types/values";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await getUser(request);
  return { userAddress: user?.wallet?.address ?? undefined };
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta(
    "Values",
    "What Intuition Box stands for: the values its members propose and back with a stake, on the Intuition graph.",
    matches,
  );

/**
 * The DAO's values: anyone proposes one, anyone stakes FOR or AGAINST it, and
 * the list ranks them by that support.
 */
export default function Values({ loaderData }: Route.ComponentProps) {
  const { userAddress } = loaderData;
  const claims = useDaoClaims("value", userAddress);
  const proposeHref = useComposerHref("value");

  return (
    <div className="w-full py-6">
      <h1 className="text-3xl font-semibold tracking-tight text-contrast">
        Values
      </h1>
      <p className="mt-2 max-w-prose text-base leading-relaxed text-muted">
        What Intuition Box stands for, written by the people in it. Propose a
        value, then stake FOR the ones you want the DAO to hold and AGAINST the
        ones you don’t. The most backed come first.
      </p>
      {/* opens the composer on a value, as the New button would */}
      <Link
        to={proposeHref}
        className={buttonVariants({ variant: "outline", className: "mt-4" })}
      >
        Propose a value
      </Link>

      <section className="mt-8" aria-label="Proposed values">
        {claims.isLoading ? (
          <p className="text-muted">Loading values…</p>
        ) : claims.error ? (
          <p className="text-danger">
            Values couldn’t be loaded. Refresh the page.
          </p>
        ) : claims.data?.triples.length ? (
          <ClaimVote
            kind="value"
            triplesData={claims.data}
            userAddress={userAddress}
            stakes="Staking FOR says Intuition Box should hold this value, AGAINST says it shouldn’t."
          />
        ) : (
          <div className="rounded-lg border border-dashed border-edge px-6 py-14 text-center">
            <p className="text-lg font-semibold text-contrast">
              No value proposed yet
            </p>
            <p className="mt-1 text-sm text-muted">
              Be the first to say what Intuition Box stands for.
            </p>
            <Link
              to={proposeHref}
              className={buttonVariants({
                variant: "outline",
                className: "mt-4",
              })}
            >
              Propose a value
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
