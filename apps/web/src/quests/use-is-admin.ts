import { useAccount } from "wagmi";

import { isAdmin } from "./admins";

/** Whether the connected wallet is a quest admin (glossary, Admin). */
export function useIsAdmin(): { isAdmin: boolean } {
  const { address } = useAccount();
  return { isAdmin: !!address && isAdmin(address) };
}
