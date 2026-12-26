import { renderHook } from "@testing-library/react";
import type { Address } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";

import { writeWalletCookie } from "@/lib/wallet-cookie";

import { useOwner } from "./use-owner";

const ME: Address = "0x00000000000000000000000000000000000000Aa";
const OTHER: Address = "0x00000000000000000000000000000000000000bB";
const address = vi.fn<() => Address | undefined>();
vi.mock("@/lib/use-auth", () => ({ useAuth: () => ({ address: address() }) }));

/** The home of whoever `wallet` is, and who it is of once they change. */
const open = (wallet: Address | undefined) => {
  address.mockReturnValue(wallet);
  if (wallet) writeWalletCookie(wallet.toLowerCase());
  const { result, rerender } = renderHook(() => useOwner());
  return {
    owner: () => result.current,
    become: (next: Address | undefined) => {
      address.mockReturnValue(next);
      rerender();
    },
  };
};

afterEach(() => writeWalletCookie(null));

describe("Whose home it is", () => {
  it("stays its owner’s while a slow wallet connects back", () => {
    const home = open(ME);
    // wagmi gives up on it after a second, and it answers a moment later (ADR 0101)
    home.become(undefined);
    expect(home.owner()).toBe(ME);
    home.become(ME);
    expect(home.owner()).toBe(ME);
  });

  it("is a visitor’s again once the wallet is gone for good", () => {
    const home = open(ME);
    // the button that disconnects clears the cookie at once, and any other way five seconds later
    writeWalletCookie(null);
    home.become(undefined);
    expect(home.owner()).toBeUndefined();
  });

  it("is another’s as soon as another account connects", () => {
    const home = open(ME);
    home.become(OTHER);
    expect(home.owner()).toBe(OTHER);
    // its cookie isn't written yet: nobody is given the home of the one before
    home.become(undefined);
    expect(home.owner()).toBeUndefined();
  });

  it("is a visitor’s for who never connected", () => {
    expect(open(undefined).owner()).toBeUndefined();
  });
});
