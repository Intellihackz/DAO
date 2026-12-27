// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ZodError } from "zod";

import { articlesOf } from "./articles";
import { crowdOf } from "./discord";
import { shippedOf } from "./shipped";

describe("articlesOf", () => {
  const item = (title: string, day: string, link = "https://medium.com/p/1") =>
    `<item><title><![CDATA[${title}]]></title><link>${link}?source=rss</link><guid isPermaLink="false">${link}</guid><pubDate>${day}</pubDate></item>`;

  it("reads a feed, the latest first, without what the address says of the reader", () => {
    expect(
      articlesOf(
        `<rss><title>Blog</title>${item("Older &#8212; one", "Fri, 12 Jun 2026 21:21:18 GMT")}${item("Q&amp;A", "Mon, 24 Aug 2026 19:39:04 GMT", "https://medium.com/p/2")}</rss>`,
      ),
    ).toEqual([
      {
        id: "https://medium.com/p/2",
        title: "Q&A",
        url: "https://medium.com/p/2",
        at: "2026-08-24T19:39:04.000Z",
      },
      {
        id: "https://medium.com/p/1",
        title: "Older — one",
        url: "https://medium.com/p/1",
        at: "2026-06-12T21:21:18.000Z",
      },
    ]);
  });

  it("leaves out what can’t be opened or dated", () => {
    expect(
      articlesOf(
        `${item("A", "soon")}${item("B", "Fri, 12 Jun 2026 21:21:18 GMT", "javascript:alert(1)")}<item></item>`,
      ),
    ).toEqual([]);
  });
});

describe("shippedOf", () => {
  const change = (over: object = {}) => ({
    id: 1,
    title: "Inbox: one page (ADR 0179)",
    html_url: "https://github.com/intuition-box/DAO/pull/128",
    repository_url: "https://api.github.com/repos/intuition-box/DAO",
    user: { login: "saulodigital" },
    pull_request: { merged_at: "2026-12-25T23:01:20Z" },
    ...over,
  });

  it("says what went in, where and by whom, the latest first", () => {
    const later = change({
      id: 2,
      title: "Later",
      pull_request: { merged_at: "2026-12-26T00:00:00Z" },
    });
    expect(shippedOf({ items: [change(), later] })).toEqual([
      expect.objectContaining({ id: "2", title: "Later" }),
      {
        id: "1",
        title: "Inbox: one page",
        url: "https://github.com/intuition-box/DAO/pull/128",
        app: "DAO",
        by: "saulodigital",
        at: "2026-12-25T23:01:20Z",
      },
    ]);
  });

  it("leaves out what was closed without going in, and refuses another answer", () => {
    expect(
      shippedOf({ items: [change({ pull_request: { merged_at: null } })] }),
    ).toEqual([]);
    expect(() => shippedOf({ message: "rate limited" })).toThrow(ZodError);
  });
});

describe("crowdOf", () => {
  it("reads the two counts, and refuses another answer", () => {
    expect(
      crowdOf({
        approximate_member_count: 49_225,
        approximate_presence_count: 961,
        guild: {},
      }),
    ).toEqual({ members: 49_225, online: 961 });
    expect(() => crowdOf({ message: "Unknown Invite" })).toThrow(ZodError);
  });
});
