import { useState } from "react";

import { walletFailure } from "@intuition-box/core/delegation/wallet-errors";
import { INTUITION } from "@intuition-box/core/intuition/network";

import { useAuth } from "@/lib/use-auth";

export type TxState =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "done" }
  | { kind: "error"; message: string };

/**
 * The sentence a failed action shows: a cause the person can fix when the
 * wallet has one, else the error's own first line.
 */
export function txErrorMessage(err: unknown): string {
  const cause = walletFailure(err, INTUITION.chain);
  if (cause) return cause;
  const raw = err instanceof Error ? err.message : String(err);
  // wallet rejections are long and noisy
  return /user (rejected|denied)/i.test(raw)
    ? "You cancelled the transaction in your wallet."
    : raw.split("\n")[0];
}

/**
 * Runs an on-chain action with a busy / done / error state. Asks to connect a
 * wallet first when none is connected.
 */
export function useTxAction() {
  const { authenticated, login } = useAuth();
  const [state, setState] = useState<TxState>({ kind: "idle" });

  const run = async (action: () => Promise<void>) => {
    if (!authenticated) {
      login();
      return;
    }
    setState({ kind: "busy" });
    try {
      await action();
      setState({ kind: "done" });
    } catch (err) {
      console.error(err);
      setState({ kind: "error", message: txErrorMessage(err) });
    }
  };

  return { state, run, authenticated, reset: () => setState({ kind: "idle" }) };
}
