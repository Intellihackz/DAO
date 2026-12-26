// @vitest-environment node
import { describe, expect, it } from "vitest";

import { upcomingEvents } from "./calendar";

const NOW = new Date("2026-12-26T18:00:00Z");
const calendar = (...events: string[]) =>
  [
    "BEGIN:VCALENDAR",
    "BEGIN:VTIMEZONE",
    "TZID:America/Chicago",
    "BEGIN:STANDARD",
    "DTSTART:19701101T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
    ...events.map((event) => `BEGIN:VEVENT\n${event}\nEND:VEVENT`),
    "END:VCALENDAR",
  ].join("\r\n");
const read = (days: number, ...events: string[]) =>
  upcomingEvents(calendar(...events), { now: NOW, days }).map(
    ({ title, start }) => `${start.slice(0, 16)} ${title}`,
  );

const CALL = [
  "UID:call",
  "DTSTART;TZID=America/Chicago:20260806T120000",
  "RRULE:FREQ=WEEKLY;WKST=SU;INTERVAL=2;BYDAY=TH",
  "SUMMARY:Community call",
].join("\n");

describe("upcomingEvents", () => {
  it("lists what is to come, the soonest first, and nothing past", () => {
    expect(
      read(
        30,
        "UID:b\nDTSTART:20270110T170000Z\nSUMMARY:Later",
        "UID:a\nDTSTART:20261227T170000Z\nSUMMARY:Sooner",
        "UID:c\nDTSTART:20261215T180000Z\nSUMMARY:Over",
        "UID:d\nDTSTART:20270301T180000Z\nSUMMARY:Too far",
      ),
    ).toEqual(["2026-12-27T17:00 Sooner", "2027-01-10T17:00 Later"]);
  });

  it("brings a call back every two weeks, at the same hour there, summer and winter", () => {
    // noon in Chicago is 17:00 UTC in August and 18:00 in January
    expect(read(30, CALL)).toEqual([
      "2027-01-07T18:00 Community call",
      "2027-01-21T18:00 Community call",
    ]);
    expect(
      upcomingEvents(calendar(CALL), {
        now: new Date("2026-08-05T00:00:00Z"),
        days: 3,
      })[0].start,
    ).toBe("2026-08-06T17:00:00.000Z");
  });

  it("leaves out a call that was skipped, and shows one that moved once, where it moved", () => {
    expect(
      read(
        30,
        `${CALL}\nEXDATE;TZID=America/Chicago:20270121T120000`,
        [
          "UID:call",
          "RECURRENCE-ID;TZID=America/Chicago:20270107T120000",
          "DTSTART;TZID=America/Chicago:20270108T090000",
          "SUMMARY:Community call",
        ].join("\n"),
      ),
    ).toEqual(["2027-01-08T15:00 Community call"]);
  });

  it("stops a series where it ends", () => {
    expect(
      read(
        60,
        "UID:x\nDTSTART:20261204T160000Z\nRRULE:FREQ=WEEKLY;UNTIL=20270105T000000Z;BYDAY=FR\nSUMMARY:Friday",
      ),
    ).toEqual(["2027-01-01T16:00 Friday"]);
  });

  it("stops a series after as many calls as it was given", () => {
    expect(
      read(
        60,
        "UID:x\nDTSTART:20261218T160000Z\nRRULE:FREQ=WEEKLY;COUNT=3;BYDAY=FR\nSUMMARY:Friday",
      ),
    ).toEqual(["2027-01-01T16:00 Friday"]);
  });

  it("ends, whatever a series says of its weeks", () => {
    expect(
      read(
        10,
        "UID:x\nDTSTART:20261218T160000Z\nRRULE:FREQ=WEEKLY;INTERVAL=0;BYDAY=FR\nSUMMARY:Friday",
      ),
    ).toEqual(["2027-01-01T16:00 Friday"]);
  });

  it("holds with what nobody means, a number too large or an end before the start", () => {
    expect(
      read(
        10,
        "UID:x\nDTSTART;TZID=America/Chicago:20261225T100000\nRRULE:FREQ=WEEKLY;COUNT=99999999999999;BYDAY=FR\nSUMMARY:For ever",
        "UID:y\nDTSTART;TZID=America/Chicago:20261228T100000\nRRULE:FREQ=WEEKLY;INTERVAL=99999999999999;BYDAY=MO\nSUMMARY:Once",
        "UID:z\nDTSTART:20261226T173000Z\nDTEND:20261226T160000Z\nSUMMARY:Backwards",
      ),
    ).toEqual([
      "2026-12-26T17:30 Backwards",
      "2026-12-28T16:00 Once",
      "2027-01-01T16:00 For ever",
    ]);
  });

  it("leaves out only the event whose clock nobody knows", () => {
    expect(
      read(
        30,
        "UID:a\nDTSTART;TZID=Romance Standard Time:20261227T170000\nSUMMARY:When?",
        "UID:b\nDTSTART:20261228T170000Z\nSUMMARY:Known",
      ),
    ).toEqual(["2026-12-28T17:00 Known"]);
  });

  it("keeps a call that has just started, and a day until it is over", () => {
    expect(
      read(
        3,
        "UID:a\nDTSTART:20261226T173000Z\nSUMMARY:Half an hour ago",
        "UID:b\nDTSTART;VALUE=DATE:20261226\nSUMMARY:Today",
        "UID:c\nDTSTART:20261226T160000Z\nSUMMARY:Two hours ago",
      ),
    ).toEqual(["2026-12-26T00:00 Today", "2026-12-26T17:30 Half an hour ago"]);
  });

  it("keeps an event until it ends, an evening or several days", () => {
    expect(
      read(
        3,
        "UID:a\nDTSTART:20261226T150000Z\nDTEND:20261226T190000Z\nSUMMARY:Workshop",
        "UID:b\nDTSTART:20261226T150000Z\nDTEND:20261226T160000Z\nSUMMARY:Over",
        "UID:c\nDTSTART;VALUE=DATE:20261224\nDTEND;VALUE=DATE:20261229\nSUMMARY:Hackathon",
      ),
    ).toEqual(["2026-12-24T00:00 Hackathon", "2026-12-26T15:00 Workshop"]);
  });

  it("says when each one ends, a call of a series as long as the first", () => {
    const [event] = upcomingEvents(
      calendar(`${CALL}\nDTEND;TZID=America/Chicago:20260806T130000`),
      { now: NOW, days: 14 },
    );
    expect(event).toMatchObject({
      start: "2027-01-07T18:00:00.000Z",
      end: "2027-01-07T19:00:00.000Z",
    });
  });

  it("keeps a whole day until it is over everywhere, for each browser to tell", () => {
    const day = "UID:a\nDTSTART;VALUE=DATE:20261225\nSUMMARY:Holiday";
    const at = (now: string) =>
      upcomingEvents(calendar(day), { now: new Date(now), days: 3 }).length;
    // still the 25th in California
    expect(at("2026-12-26T05:00:00Z")).toBe(1);
    expect(at("2026-12-26T12:00:00Z")).toBe(0);
  });

  it("reads long and escaped names, and where one joins", () => {
    const [event] = upcomingEvents(
      calendar(
        [
          "UID:a",
          "DTSTART:20261227T170000Z",
          "SUMMARY:Demo\\, live: the state of the DA",
          " O",
          "LOCATION:https://x.com/i/spaces/1jGX?s=20",
          "BEGIN:VALARM",
          "SUMMARY:An alarm",
          "END:VALARM",
        ].join("\n"),
      ),
      { now: NOW, days: 3 },
    );
    expect(event).toMatchObject({
      title: "Demo, live: the state of the DAO",
      url: "https://x.com/i/spaces/1jGX?s=20",
      isAllDay: false,
    });
  });

  it("reads what is between quotes as one, and isn’t held up by a quote left open", () => {
    const people = Array.from({ length: 40 }, (_, i) => `;X${i}=a`).join("");
    expect(
      read(
        3,
        'UID:a\nDTSTART;TZID="America/Chicago";X="a:b":20261227T120000\nSUMMARY:Quoted',
        `UID:b\nDTSTART:20261227T190000Z\nATTENDEE${people}"\nSUMMARY:Left open`,
      ),
    ).toEqual(["2026-12-27T18:00 Quoted", "2026-12-27T19:00 Left open"]);
  });

  it("leaves out what was called off, and what was written twice", () => {
    expect(
      read(
        3,
        "UID:a\nDTSTART:20261227T120000Z\nSUMMARY:AMA",
        "UID:b\nDTSTART:20261227T120000Z\nSUMMARY:ama",
        "UID:c\nDTSTART:20261227T130000Z\nSUMMARY:Off\nSTATUS:CANCELLED",
      ),
    ).toEqual(["2026-12-27T12:00 AMA"]);
  });

  it("finds nothing in what is no calendar", () => {
    expect(
      upcomingEvents("<html>Not found</html>", { now: NOW, days: 30 }),
    ).toEqual([]);
  });
});
