/**
 * The community's calendar, from the public address Google gives it in the
 * iCalendar format (RFC 5545). It reads what that calendar uses: events, days
 * with no hour, and calls that come back every week or two.
 */

export interface CalendarEvent {
  id: string;
  title: string;
  /** When it starts, ISO 8601 in UTC. A day with no hour starts at midnight UTC. */
  start: string;
  /** When it is over, the same way. */
  end: string;
  isAllDay: boolean;
  /** Where one joins, when the calendar gives an address. */
  url?: string;
}

export interface UpcomingOptions {
  now: Date;
  /** How far ahead to look. */
  days: number;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** An event that doesn't say when it ends is there for a while, for whoever joins late. */
const LATE = HOUR;
/** A day is over there last, west of everywhere. */
const LAST_MIDNIGHT = 12 * HOUR;

interface Line {
  name: string;
  params: string;
  value: string;
}
type Entry = Line[];

/** Its lines, the ones folded over several put back together (RFC 5545, 3.1). */
const unfold = (ics: string) => ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);

/** A line in its three parts. The first colon that isn't between quotes comes before its value. */
function lineOf(text: string): Line | null {
  let isQuoted = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') isQuoted = !isQuoted;
    else if (text[i] === ":" && !isQuoted) {
      const [name] = text.slice(0, i).split(";", 1);
      return {
        name,
        params: text.slice(name.length, i),
        value: text.slice(i + 1),
      };
    }
  }
  return null;
}

const textOf = (value: string) =>
  value
    .replace(/\\([\\;,nN])/g, (_, c: string) => (/n/i.test(c) ? " " : c))
    .trim();

/** Each event as its own lines, without the ones of what it holds, an alarm. */
function entriesOf(ics: string): Entry[] {
  const entries: Entry[] = [];
  let entry: Entry | null = null;
  /** How deep in what the event holds. */
  let inside = 0;
  for (const text of unfold(ics)) {
    const line = lineOf(text);
    if (!line) continue;
    const { name, value } = line;
    if (value === "VEVENT") {
      if (name === "END" && entry) entries.push(entry);
      entry = name === "BEGIN" ? [] : null;
      inside = 0;
    } else if (!entry) continue;
    else if (name === "BEGIN") inside++;
    else if (name === "END") inside--;
    else if (inside === 0) entry.push(line);
  }
  return entries;
}

/** What a clock in `timeZone` shows at an instant, as if it were UTC's. */
function clockAt(instant: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    })
      .formatToParts(instant)
      .map(({ type, value }) => [type, Number(value)]),
  );
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
}

/** The instant a clock in `timeZone` shows `clock`. Asked twice, for the days it changes. */
function instantOf(clock: number, timeZone: string): number {
  const offsetAt = (instant: number) => clockAt(instant, timeZone) - instant;
  return clock - offsetAt(clock - offsetAt(clock));
}

/** Whether a time zone is one this machine knows: a calendar can carry a name of its own. */
function isZone(timeZone: string): boolean {
  try {
    return !!new Intl.DateTimeFormat("en-US", { timeZone });
  } catch {
    return false;
  }
}

interface Time {
  /** What the clock shows there, as if it were UTC's: what comes back every week. */
  clock: number;
  instantOf: (clock: number) => number;
  isAllDay: boolean;
}

function timeOf({ params, value }: Line): Time | null {
  const [, y, m, d, h, min, s, z] =
    /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?$/.exec(value) ?? [];
  if (!y) return null;
  const clock = Date.UTC(+y, +m - 1, +d, +(h ?? 0), +(min ?? 0), +(s ?? 0));
  const zone = z ? undefined : /TZID="?([^";:]+)/.exec(params)?.[1];
  // no hour is better than a wrong one
  if (zone && !isZone(zone)) return null;
  return {
    clock,
    isAllDay: h === undefined,
    instantOf: zone ? (at) => instantOf(at, zone) : (at) => at,
  };
}

/** More than anyone plans: past it, a date is no date at all. */
const MOST = 1_000;
/** A number a rule gives, `COUNT=4`. */
function numberIn(rule: string, name: string): number | undefined {
  const given = new RegExp(`(?:^|;)${name}=(\\d+)`).exec(rule)?.[1];
  return given === undefined ? undefined : Math.min(MOST, Number(given));
}

/** How long until an event comes back, for the ones every week or two. */
function weeksBetween(rule: string): number | null {
  if (!/(^|;)FREQ=WEEKLY/.test(rule)) return null;
  // two days a week would be two events each week, which this calendar has none of
  if (/BYDAY=[^;]*,/.test(rule)) return null;
  // one that never moved on would never end
  return Math.max(1, numberIn(rule, "INTERVAL") ?? 1);
}

/** The events to come and the ones under way, the soonest first. A whole day stays until it is over everywhere. */
export function upcomingEvents(
  ics: string,
  { now, days }: UpcomingOptions,
): CalendarEvent[] {
  const from = now.getTime();
  const to = now.getTime() + days * DAY;
  const entries = entriesOf(ics);
  const get = (entry: Entry, name: string) =>
    entry.find((line) => line.name === name);
  const uidOf = (entry: Entry) => get(entry, "UID")?.value ?? "";
  // one of a series that was moved is an event of its own, in place of the one it was
  const moved = new Set(
    entries.flatMap((entry) => {
      const line = get(entry, "RECURRENCE-ID");
      const time = line && timeOf(line);
      return time ? [`${uidOf(entry)}@${time.instantOf(time.clock)}`] : [];
    }),
  );

  const events = entries.flatMap((entry): CalendarEvent[] => {
    const line = get(entry, "DTSTART");
    const time = line && timeOf(line);
    if (!time || get(entry, "STATUS")?.value === "CANCELLED") return [];
    const uid = uidOf(entry);
    const place = textOf(get(entry, "LOCATION")?.value ?? "");
    const endLine = get(entry, "DTEND");
    const endTime = endLine && timeOf(endLine);
    const lasts = endTime
      ? endTime.instantOf(endTime.clock) - time.instantOf(time.clock)
      : 0;
    const length = lasts > 0 ? lasts : time.isAllDay ? DAY : LATE;
    const eventAt = (instant: number): CalendarEvent => ({
      id: `${uid}@${instant}`,
      title: textOf(get(entry, "SUMMARY")?.value ?? ""),
      start: new Date(instant).toISOString(),
      end: new Date(instant + length).toISOString(),
      isAllDay: time.isAllDay,
      ...(/^https?:\/\/\S+$/.test(place) && { url: place }),
    });
    const isNear = (instant: number) =>
      instant + length + (time.isAllDay ? LAST_MIDNIGHT : 0) > from &&
      instant <= to;

    const rule = get(entry, "RRULE")?.value ?? "";
    const weeks = weeksBetween(rule);
    if (weeks === null) {
      const instant = time.instantOf(time.clock);
      return isNear(instant) ? [eventAt(instant)] : [];
    }
    const step = weeks * 7 * DAY;
    // a series ends on a day, after a number of calls, or never
    const until = /UNTIL=([^;]+)/.exec(rule)?.[1];
    const lastTime =
      until && timeOf({ name: "UNTIL", params: "", value: until });
    const calls = numberIn(rule, "COUNT");
    const last = lastTime
      ? lastTime.clock
      : calls
        ? time.instantOf(time.clock + (calls - 1) * step)
        : to;
    const skipped = new Set(
      entry
        .filter(({ name }) => name === "EXDATE")
        .flatMap(({ params, value }) =>
          value.split(",").map((day) => {
            const at = timeOf({ name: "EXDATE", params, value: day });
            return at?.instantOf(at.clock);
          }),
        ),
    );
    const found: CalendarEvent[] = [];
    // a series may have started years ago: it is entered near today
    const past = Math.max(
      0,
      Math.floor((from - length - time.clock) / step) - 1,
    );
    for (let clock = time.clock + past * step; ; clock += step) {
      const instant = time.instantOf(clock);
      if (instant > Math.min(last, to)) break;
      if (
        isNear(instant) &&
        !skipped.has(instant) &&
        !moved.has(`${uid}@${instant}`)
      )
        found.push(eventAt(instant));
    }
    return found;
  });

  // the same call is written twice now and then, by two people
  const seen = new Set<string>();
  return events
    .filter(({ title }) => title)
    .sort((a, b) => a.start.localeCompare(b.start))
    .filter(({ start, title }) => {
      const key = `${start} ${title.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
