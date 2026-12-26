import { describe, expect, it } from "vitest";

import { isCalendarDay, nextFreeWeek, utcDayOf, weekFrom } from "./quest-days";

const at = (iso: string) => new Date(iso);

describe("The days of a quest", () => {
  it("runs a week from its first day, the last one included", () => {
    expect(weekFrom("2026-12-28")).toEqual({
      start: "2026-12-28",
      end: "2027-01-03",
    });
    expect(weekFrom("2028-02-26").end).toBe("2028-03-03");
  });

  it("reads an instant's day in UTC", () => {
    expect(utcDayOf(at("2026-12-27T23:59:59.999Z"))).toBe("2026-12-27");
    expect(utcDayOf(at("2026-12-28T01:00:00+02:00"))).toBe("2026-12-27");
  });

  it("knows a day of the calendar from one that is being typed", () => {
    expect(isCalendarDay("2026-12-28")).toBe(true);
    for (const typed of [
      "",
      "0002-12-28",
      "0202-12-28",
      "12026-12-28",
      "2026-02-30",
    ])
      expect(isCalendarDay(typed), typed).toBe(false);
  });
});

describe("nextFreeWeek: the week a quest gets unless an admin picks another", () => {
  const now = at("2026-12-23T16:00:00Z");

  it("starts today when no quest is scheduled", () => {
    expect(nextFreeWeek([], now)).toEqual({
      start: "2026-12-23",
      end: "2026-12-29",
    });
  });

  it("starts the day after the last scheduled quest ends, in whatever order they come", () => {
    expect(
      nextFreeWeek(
        [
          at("2026-12-20T23:59:59.999Z"),
          at("2027-01-03T23:59:59.999Z"),
          at("2026-12-27T23:59:59.999Z"),
        ],
        now,
      ),
    ).toEqual({ start: "2027-01-04", end: "2027-01-10" });
  });

  it("starts tomorrow while one ends today", () => {
    expect(nextFreeWeek([at("2026-12-23T23:59:59.999Z")], now).start).toBe(
      "2026-12-24",
    );
  });

  it("never starts in the past", () => {
    for (const end of ["2026-12-22T23:59:59.999Z", "2026-11-30T23:59:59.999Z"])
      expect(nextFreeWeek([at(end)], now).start).toBe("2026-12-23");
  });
});
