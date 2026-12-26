import type { Holding } from "@intuition-box/core/treasury/holdings";
import type { SafeKey } from "@intuition-box/core/treasury/safes";
import type { Stream } from "@intuition-box/core/treasury/streams";
import type {
  MonthlyFlow,
  Transfer,
} from "@intuition-box/core/treasury/transfers";
import type { Address } from "viem";

/** One of the DAO's Safes, as last read from Ethereum. */
export interface TreasurySafe {
  key: SafeKey;
  name: string;
  role: string;
  address: Address;
  /** How many signers a transfer needs. `null` when it could not be read. */
  threshold: number | null;
  /** Empty when the signers could not be read. */
  signers: Address[];
  /** Every allowlisted token whose balance was read, zero balances included. */
  holdings: Holding[];
  totalUsd: number;
}

/**
 * The DAO's funds, as the server read them: plain values only, so a loader
 * can return it as it is.
 */
export interface Treasury {
  /** When the server put this together, ISO 8601 in UTC. */
  readAt: string;
  /** USD per ETH. `null` when the price feed could not be read. */
  ethPrice: number | null;
  totalUsd: number;
  safes: TreasurySafe[];
  /** Both Safes' transfers, newest first, a transfer between them once. */
  transfers: Transfer[];
  flows: MonthlyFlow[];
  /** Whether both Safes' transfers could be read, now or earlier: without one of them the flows are wrong. */
  hasFlows: boolean;
  /** The payments made little by little by a Safe's module, per recipient. */
  streams: Stream[];
  /**
   * Only each Safe's latest 100 transfers are read, spam included. When that
   * cuts a Safe's history short, `transfers` and `flows` are whole only from
   * this date on, so the flow of its month and of earlier ones is partial.
   * `null` when nothing is missing.
   */
  transfersSince: string | null;
  /** One plain sentence for each thing that could not be read. */
  errors: string[];
}
