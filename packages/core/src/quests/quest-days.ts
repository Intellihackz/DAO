import { QUEST_DURATION_DAYS } from "./constants";
import { utcDayStart } from "./schedule";

/** The days a quest runs on, "YYYY-MM-DD" with the last one included, read in UTC (ADR 0010). */
export interface QuestDays {
  start: string;
  end: string;
}

const DAY = 86_400;

/** The UTC day an instant falls on, "YYYY-MM-DD". */
export const utcDayOf = (at: Date): string => at.toISOString().slice(0, 10);

const daysAfter = (day: string, n: number): string =>
  utcDayOf(new Date((utcDayStart(day) + n * DAY) * 1000));

/** Whether this is a day of the calendar. "0202-12-28" is a year being typed. */
export function isCalendarDay(day: string): boolean {
  if (!/^[1-9]/.test(day)) return false;
  try {
    utcDayStart(day);
    return true;
  } catch {
    return false;
  }
}

/** The week from a day on, how long a quest runs unless an admin picks another last day. */
export const weekFrom = (start: string): QuestDays => ({
  start,
  end: daysAfter(start, QUEST_DURATION_DAYS - 1),
});

/**
 * The next free week: from the day after the last scheduled quest ends, or
 * from today when none runs any more. `ends` are the scheduled quests' ends.
 */
export function nextFreeWeek(ends: readonly Date[], now: Date): QuestDays {
  const today = utcDayOf(now);
  // days compare as text; "" comes before any of them
  const last = ends
    .map(utcDayOf)
    .reduce((latest, end) => (end > latest ? end : latest), "");
  return weekFrom(last < today ? today : daysAfter(last, 1));
}
