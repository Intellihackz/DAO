import { articlesOf } from "@intuition-box/core/community/articles";
import {
  upcomingEvents,
  type CalendarEvent,
} from "@intuition-box/core/community/calendar";
import { crowdOf } from "@intuition-box/core/community/discord";
import { shippedOf } from "@intuition-box/core/community/shipped";

import { remember } from "@/lib/remember.server";

import type { Community } from "./types";

/**
 * What goes on around the DAO, from places anyone can read without a key. The
 * server asks each one once for every visitor, so none of them learns who
 * visits, and one that is down leaves its own tile out.
 */

const MINUTE = 60_000;
const FETCH_TIMEOUT_MS = 4_000;
/** How far ahead the calendar is read. */
const DAYS_AHEAD = 45;
const SHOWN = 6;

const CALENDAR =
  "https://calendar.google.com/calendar/ical/c_4ce8c52fab8e3c45604a34b6d61a3c85299a73806bdeb1f261b1deefa20e27b2%40group.calendar.google.com/public/basic.ics";
const BLOG = "https://medium.com/feed/0xintuition";
/** Every change merged in the community's repositories, the last ones touched first. */
const MERGED =
  "https://api.github.com/search/issues?q=org:intuition-box+is:pr+is:merged&sort=updated&order=desc&per_page=40";
const DISCORD =
  "https://discord.com/api/v10/invites/0xintuition?with_counts=true";

async function ask(url: string): Promise<Response> {
  const response = await fetch(url, {
    headers: { "User-Agent": "intuition.box DAO" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok)
    throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response;
}

/** The calendar as it is written: what is to come moves on with the clock. */
async function readCalendar(): Promise<string> {
  const calendar = await (await ask(CALENDAR)).text();
  if (!calendar.startsWith("BEGIN:VCALENDAR"))
    throw new Error("The calendar answered with something else");
  return calendar;
}

/** What is to come in the calendar, or null when nothing can be made of it. */
function eventsIn(calendar: string | undefined): CalendarEvent[] | null {
  if (!calendar) return null;
  try {
    return upcomingEvents(calendar, {
      now: new Date(),
      days: DAYS_AHEAD,
    }).slice(0, SHOWN);
  } catch (error) {
    console.error("Making sense of the community's calendar failed", error);
    return null;
  }
}

export async function getCommunity(): Promise<Community> {
  const [calendar, articles, shipped, crowd] = await Promise.all([
    remember("the community's calendar", 30 * MINUTE, readCalendar),
    remember("the blog", 60 * MINUTE, async () =>
      articlesOf(await (await ask(BLOG)).text()),
    ),
    // GitHub gives 10 searches a minute with no key
    remember("what was merged", 10 * MINUTE, async () =>
      shippedOf(await (await ask(MERGED)).json()),
    ),
    remember("Discord's counts", 5 * MINUTE, async () =>
      crowdOf(await (await ask(DISCORD)).json()),
    ),
  ]);
  return {
    events: eventsIn(calendar.data),
    articles: articles.data?.slice(0, SHOWN) ?? null,
    shipped: shipped.data?.slice(0, SHOWN) ?? null,
    crowd: crowd.data ?? null,
  };
}
