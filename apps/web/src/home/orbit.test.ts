import { keccak256, numberToHex } from "viem";
import { describe, expect, it } from "vitest";

import { RADIUS, spotsOf, starOf, type Ring } from "./orbit";

const far = ({ x, y }: { x: number; y: number }) => Math.hypot(x - 50, y - 50);
const around = (n: number, ring: Ring) =>
  Array.from({ length: n }, (_, i) => ({ id: `${ring}-${i}`, ring }));

describe("spotsOf", () => {
  it("puts each on its ring, the first of the inner one at the top", () => {
    const spots = spotsOf([...around(6, 1), ...around(9, 2)]);
    expect(spots.size).toBe(15);
    expect(spots.get("1-0")?.x).toBeCloseTo(50);
    expect(spots.get("1-0")?.y).toBeCloseTo(50 - RADIUS[1]);
    for (const [id, spot] of spots)
      expect(far(spot)).toBeCloseTo(RADIUS[id.startsWith("1") ? 1 : 2]);
  });

  it("leaves the same room between neighbors", () => {
    const spots = [...spotsOf(around(5, 2)).values()];
    const gaps = spots.map((spot, i) => {
      const next = spots[(i + 1) % spots.length];
      return Math.hypot(spot.x - next.x, spot.y - next.y);
    });
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]);
  });
});

describe("starOf", () => {
  const ADDRESS = "0xF3c0ce43A91648bcb17465a325031Ddf90294109";

  it("gives an account the same place every time, whatever its case", () => {
    expect(starOf(ADDRESS)).toEqual(starOf(ADDRESS.toLowerCase()));
  });

  it("keeps every star in the sky and off the middle", () => {
    for (let i = 0; i < 300; i++) {
      const address = keccak256(numberToHex(i)).slice(0, 42);
      const from = far(starOf(address));
      expect(from).toBeGreaterThanOrEqual(11);
      expect(from).toBeLessThanOrEqual(49);
    }
  });

  it("spreads the accounts all around, the first ones by address too", () => {
    // what the indexer gives of more than it was asked for: 0x00… to 0x3f…
    const first = Array.from({ length: 120 }, (_, i) => {
      const start = Math.floor(i / 2)
        .toString(16)
        .padStart(2, "0");
      return `0x${start}${keccak256(numberToHex(i)).slice(-38)}`;
    });
    const quarters = first.map((address) => {
      const { x, y } = starOf(address);
      return `${x < 50 ? "left" : "right"} ${y < 50 ? "top" : "bottom"}`;
    });
    for (const quarter of [
      "left top",
      "right top",
      "left bottom",
      "right bottom",
    ])
      expect(
        quarters.filter((each) => each === quarter).length,
      ).toBeGreaterThan(15);
  });
});
