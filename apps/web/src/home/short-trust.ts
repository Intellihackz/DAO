import { INTUITION } from "@intuition-box/core/intuition/network";
import { formatEther } from "viem";

/** An amount anywhere from a hundredth to thousands, short, "6.3K TRUST". */
export const shortTrust = (wei: bigint) =>
  `${Number(formatEther(wei < 0n ? -wei : wei)).toLocaleString("en-US", {
    notation: "compact",
    maximumSignificantDigits: 2,
  })} ${INTUITION.currencySymbol}`;
