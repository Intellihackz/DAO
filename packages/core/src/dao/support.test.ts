import { describe, expect, it } from "vitest";

import { netSupport, supportOf } from "./support";

const vault = (total_assets: string, position_count: number) => ({
  vaults: [
    {
      curve_id: "1",
      total_shares: total_assets,
      total_assets,
      market_cap: total_assets,
      current_share_price: "1000000000000000000",
      position_count,
    },
  ],
});
const held = (shares: string) => [{ account_id: "0x1", shares, curve_id: "1" }];
const none = { positions: [], counter_positions: [] };

describe("supportOf", () => {
  it("reads both sides in wei, exact past what a float holds", () => {
    const support = supportOf({
      term: vault("9007199254740993000000001", 2),
      counter_term: vault("1", 1),
      ...none,
    });
    expect(support).toEqual({
      for: 9007199254740993000000001n,
      against: 1n,
      backers: 3,
      mine: null,
    });
    expect(netSupport(support)).toBe(9007199254740993000000000n);
  });

  it("is zero for a claim nobody staked on", () => {
    expect(
      supportOf({ term: null, counter_term: { vaults: [] }, ...none }),
    ).toEqual({ for: 0n, against: 0n, backers: 0, mine: null });
  });

  it("leaves out what MultiVault locks in a new claim's vaults, which nobody holds", () => {
    expect(
      supportOf({
        term: vault("188632936100410417", 12),
        counter_term: vault("1000000", 0),
        ...none,
      }),
    ).toEqual({
      for: 188632936100410417n,
      against: 0n,
      backers: 12,
      mine: null,
    });
  });

  it("says which side the visitor holds", () => {
    const sides = { term: vault("1", 1), counter_term: vault("1", 1) };
    expect(
      supportOf({ ...sides, positions: held("5"), counter_positions: [] }).mine,
    ).toBe("for");
    expect(
      supportOf({
        ...sides,
        positions: held("0"),
        counter_positions: held("5"),
      }).mine,
    ).toBe("against");
  });
});
