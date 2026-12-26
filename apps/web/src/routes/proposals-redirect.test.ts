import { describe, expect, it } from "vitest";

import { loader } from "./proposals-redirect";

const to = (query: string) => {
  // the loader reads the address alone
  const answer = loader({
    url: new URL(`/proposals${query}`, "https://dao.test"),
  } as Parameters<typeof loader>[0]);
  return [answer.status, answer.headers.get("Location")];
};

describe("The old Proposals page", () => {
  it("lands for good on the first stage of the quests", () => {
    expect(to("")).toEqual([301, "/quests?stage=proposed"]);
  });

  it("keeps the rest of the query, as the composer's", () => {
    expect(to("?new=quest")).toEqual([301, "/quests?new=quest&stage=proposed"]);
  });
});
