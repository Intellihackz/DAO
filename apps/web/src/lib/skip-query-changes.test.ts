import type { ShouldRevalidateFunctionArgs } from "react-router";

import { describe, expect, it } from "vitest";

import { skipQueryChanges } from "./skip-query-changes";

const args = (from: string, to: string, formMethod?: "POST") =>
  // only what the rule reads
  ({
    currentUrl: new URL(from, "https://dao.test"),
    nextUrl: new URL(to, "https://dao.test"),
    formMethod,
    defaultShouldRevalidate: true,
  }) as ShouldRevalidateFunctionArgs;

describe("skipQueryChanges", () => {
  it("asks the server nothing when only the query changes", () => {
    expect(skipQueryChanges(args("/quests", "/quests?stage=live"))).toBe(false);
  });

  it("asks it on another page, on the same address and after a form", () => {
    expect(skipQueryChanges(args("/quests", "/members"))).toBe(true);
    // a revalidation asked for, as when a wallet connects
    expect(skipQueryChanges(args("/quests?q=a", "/quests?q=a"))).toBe(true);
    expect(skipQueryChanges(args("/quests", "/quests?q=a", "POST"))).toBe(true);
  });
});
