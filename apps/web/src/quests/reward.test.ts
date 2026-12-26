import { describe, expect, it } from "vitest";

import { cleanReward, formatReward, parseAmount } from "./reward";

describe("The amount of a reward, as typed", () => {
  it("is whole, with a comma or a space only grouping its digits", () => {
    expect(cleanReward("1,500")).toBe("1500");
    expect(cleanReward("1 500")).toBe("1500");
    expect(cleanReward("")).toBe("");
  });

  it("refuses anything else, a decimal point too", () => {
    for (const typed of ["1.5", "1,500.00", "1e3", "-5", "$250"])
      expect(cleanReward(typed), typed).toBeNull();
  });
});

describe("A reward as the claim says it", () => {
  it("reads as an amount and its currency, and back", () => {
    expect(parseAmount("1500 USDC")).toEqual({ amount: 1500, unit: "USDC" });
    expect(formatReward({ amount: 1500, unit: "USDC" })).toBe("1,500 USDC");
  });
});
