import { describe, expect, it } from "vitest";

import { daysInWords } from "./quest-dates";

const UTC = { timeZone: "UTC" } as const;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("daysInWords", () => {
  it("says the first day's year only when it is another", () => {
    const start = day("2026-12-28");
    expect(daysInWords({ start, end: day("2026-12-31") }, UTC)).toBe(
      "Dec 28 to Dec 31, 2026",
    );
    expect(daysInWords({ start, end: day("2027-01-03") }, UTC)).toBe(
      "Dec 28, 2026 to Jan 3, 2027",
    );
  });

  it("says the one day known", () => {
    expect(daysInWords({ start: day("2026-12-28") }, UTC)).toBe("Dec 28, 2026");
    expect(daysInWords({ end: day("2027-01-03") }, UTC)).toBe("Jan 3, 2027");
  });
});
