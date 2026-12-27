// @vitest-environment node
import { describe, expect, it } from "vitest";

import { liveQuest } from "./live-quest";

const quest = (id: string, stage: string, day?: number) => ({
  id,
  stage,
  end: day ? new Date(Date.UTC(2026, 11, day)) : undefined,
});

describe("liveQuest", () => {
  it("is the one that ends first when two run", () => {
    expect(
      liveQuest([
        quest("later", "live", 31),
        quest("sooner", "live", 27),
        quest("over", "ended", 20),
        quest("next", "upcoming", 25),
      ])?.id,
    ).toBe("sooner");
  });

  it("is none when nothing runs, or nobody knows until when", () => {
    expect(liveQuest([quest("over", "ended", 20)])).toBeUndefined();
    expect(liveQuest([quest("undated", "live")])).toBeUndefined();
  });
});
