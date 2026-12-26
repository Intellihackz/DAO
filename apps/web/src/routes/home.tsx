import { getCommunity } from "@/home/community.server";
import { Home } from "@/home/home";
import { MyHome } from "@/home/my-home";
import type { HomeTreasury } from "@/home/types";
import { inTime } from "@/lib/in-time.server";
import { skipQueryChanges } from "@/lib/skip-query-changes";
import { useAuth } from "@/lib/use-auth";
import { getTreasury } from "@/treasury/treasury.server";

import type { Route } from "./+types/home";

/** What the home shows of the treasury, or null when Ethereum couldn't be read. */
async function readTreasury(): Promise<HomeTreasury | null> {
  try {
    const { safes, totalUsd, flows, hasFlows } = await getTreasury();
    // every Safe unread leaves a total of zero that would read as an empty treasury
    if (!safes.some((safe) => safe.threshold !== null)) return null;
    return { totalUsd, flows: hasFlows ? flows : [] };
  } catch {
    return null;
  }
}

export function loader() {
  // not waited for: the page shows at once, and these come in after it
  return {
    treasury: inTime(readTreasury()),
    community: inTime(getCommunity()),
  };
}

// the composer lives in the query
export const shouldRevalidate = skipQueryChanges;

/**
 * The home. To a visitor it says what the DAO is and what its members decide.
 * With a wallet connected, it is theirs.
 */
export default function App({ loaderData }: Route.ComponentProps) {
  const { address } = useAuth();
  const { treasury, community } = loaderData;
  if (address)
    return (
      <MyHome
        // another wallet's home starts anew
        key={address}
        me={address}
        treasury={treasury}
        community={community}
      />
    );
  return <Home treasury={treasury} />;
}
