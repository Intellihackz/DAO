import { describe, expect, it } from "vitest";

import { loader } from "./quest-tab-redirect";

const load = (tab: string, query = "") =>
  // the params and the URL are all this loader reads
  loader({
    params: { id: "0x1c", tab },
    url: new URL(`http://x/quests/0x1c/${tab}${query}`),
  } as Parameters<typeof loader>[0]);

describe("The tabs a quest had", () => {
  it.each([
    ["overview", "/quests/0x1c"],
    ["details", "/quests/0x1c"],
    ["vote", "/quests/0x1c#entries"],
    ["activity", "/quests/0x1c#activity"],
  ])("leads /%s to its section, for good", (tab, address) => {
    const response = load(tab);
    expect(response.status).toBe(301);
    expect(response.headers.get("Location")).toBe(address);
  });

  it("keeps the query, such as the perspective of the vote", () => {
    expect(load("vote", "?view=members").headers.get("Location")).toBe(
      "/quests/0x1c?view=members#entries",
    );
  });

  it("knows no other tab", () => {
    expect(() => load("votes")).toThrow(
      expect.objectContaining({ init: { status: 404 } }),
    );
  });
});
