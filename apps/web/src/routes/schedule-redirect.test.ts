import { describe, expect, it } from "vitest";

import { loader } from "./schedule-redirect";

const QUEST = `0x${"1c".repeat(32)}`;

const to = (query: string) => {
  // the loader reads the address alone
  const answer = loader({
    url: new URL(`/schedule${query}`, "https://dao.test"),
  } as Parameters<typeof loader>[0]);
  return [answer.status, answer.headers.get("Location")];
};

describe("The old page to schedule a quest", () => {
  it("leads to the quest it was opened for, where it is scheduled now", () => {
    expect(to(`?quest=${QUEST}`)).toEqual([301, `/quests/${QUEST}`]);
  });

  it("leads to the proposals when it names none", () => {
    expect(to("")).toEqual([301, "/quests?stage=proposed"]);
    expect(to("?quest=")).toEqual([301, "/quests?stage=proposed"]);
  });

  it("follows nothing but a term ID", () => {
    for (const quest of ["../profile", "//evil.test", `${QUEST}/vote`, "0x1c"])
      expect(to(`?quest=${encodeURIComponent(quest)}`), quest).toEqual([
        301,
        "/quests?stage=proposed",
      ]);
  });
});
