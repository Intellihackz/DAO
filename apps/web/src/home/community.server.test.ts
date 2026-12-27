// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CALENDAR = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:a
DTSTART:20261231T180000Z
SUMMARY:Devs Roundtable
END:VEVENT
END:VCALENDAR`;
const FEED =
  "<item><title>The Curator Economy</title><link>https://medium.com/p/1</link><pubDate>Fri, 12 Jun 2026 21:21:18 GMT</pubDate></item>";
const MERGED = {
  items: [
    {
      id: 1,
      title: "Inbox",
      html_url: "https://github.com/intuition-box/DAO/pull/128",
      repository_url: "https://api.github.com/repos/intuition-box/DAO",
      user: { login: "saulodigital" },
      pull_request: { merged_at: "2026-12-25T23:01:20Z" },
    },
  ],
};
const INVITE = {
  approximate_member_count: 49_225,
  approximate_presence_count: 961,
};

const answers: Record<string, () => Response> = {};
const asked: string[] = [];

/** The reads anew: what they keep in memory is the module's. */
async function getCommunity() {
  const module = await import("./community.server");
  return module.getCommunity();
}

describe("getCommunity", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({
      now: new Date("2026-12-26T18:00:00Z"),
      toFake: ["Date"],
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    asked.length = 0;
    Object.assign(answers, {
      "calendar.google.com": () => new Response(CALENDAR),
      "medium.com": () => new Response(FEED),
      "api.github.com": () => Response.json(MERGED),
      "discord.com": () => Response.json(INVITE),
    });
    vi.stubGlobal("fetch", async (url: string) => {
      const { host } = new URL(url);
      asked.push(host);
      return answers[host]();
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads each place once, for every visitor", async () => {
    const community = await getCommunity();
    expect(community.events?.map(({ title }) => title)).toEqual([
      "Devs Roundtable",
    ]);
    expect(community.articles?.[0].title).toBe("The Curator Economy");
    expect(community.shipped?.[0]).toMatchObject({
      app: "DAO",
      title: "Inbox",
    });
    expect(community.crowd).toEqual({ members: 49_225, online: 961 });
    await getCommunity();
    expect(asked).toHaveLength(4);
  });

  it("leaves out only what couldn’t be read, and asks for it again a minute later", async () => {
    answers["api.github.com"] = () => new Response("", { status: 403 });
    answers["calendar.google.com"] = () => new Response("<html>");
    // an error page has no article in it, and isn't an empty blog
    answers["medium.com"] = () => new Response("<html>", { status: 500 });
    const community = await getCommunity();
    expect(community.shipped).toBeNull();
    expect(community.events).toBeNull();
    expect(community.articles).toBeNull();
    expect(community.crowd?.online).toBe(961);
    answers["api.github.com"] = () => Response.json(MERGED);
    expect((await getCommunity()).shipped).toBeNull();
    vi.setSystemTime(Date.now() + 61_000);
    expect((await getCommunity()).shipped).toHaveLength(1);
  });

  it("still has the rest when the calendar can’t be made sense of", async () => {
    vi.doMock("@intuition-box/core/community/calendar", () => ({
      upcomingEvents: () => {
        throw new RangeError("Invalid time zone specified");
      },
    }));
    const community = await getCommunity();
    vi.doUnmock("@intuition-box/core/community/calendar");
    expect(community.events).toBeNull();
    expect(community.crowd?.online).toBe(961);
  });

  it("keeps the last good answer when a place goes down", async () => {
    await getCommunity();
    answers["discord.com"] = () => new Response("", { status: 500 });
    vi.setSystemTime(Date.now() + 6 * 60_000);
    expect((await getCommunity()).crowd?.online).toBe(961);
  });
});
