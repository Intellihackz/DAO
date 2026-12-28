import { useState } from "react";

import type { Address } from "viem";

import { useAuth } from "@/lib/use-auth";
import { readWalletCookie } from "@/lib/wallet-cookie";

/**
 * Whose home it is, or nobody's for a visitor. A wallet that is slow to answer
 * is gone for a moment on its way back (ADR 0101). Its cookie waits for it, and
 * so does its home: the page is drawn again once the cookie goes.
 */
export function useOwner(): Address | undefined {
  const { address } = useAuth();
  const [last, setLast] = useState(address);
  if (address && address !== last) setLast(address);
  if (address) return address;
  return last && readWalletCookie() === last.toLowerCase() ? last : undefined;
}
