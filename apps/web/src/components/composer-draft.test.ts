import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import {
  clearDraft,
  DRAFT_KEY,
  updateDraft,
  useComposerDraft,
  type DraftField,
} from "./composer-draft";

const ALL: DraftField[] = [
  "title",
  "description",
  "brief",
  "cover",
  "account",
  "stake",
  "quest",
  "link",
];

const stored = () => JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");

beforeEach(() => {
  localStorage.clear();
  clearDraft(ALL);
});

describe("the composer's draft", () => {
  it("keeps what was typed, in this browser", () => {
    const { result } = renderHook(() => useComposerDraft());
    act(() => updateDraft({ title: "Give actionable feedback" }));
    act(() => updateDraft({ brief: "https://example.com/brief" }));

    const draft = {
      title: "Give actionable feedback",
      brief: "https://example.com/brief",
    };
    expect(result.current).toEqual(draft);
    expect(stored()).toEqual(draft);
  });

  it("forgets only the fields a publish used", () => {
    updateDraft({
      title: "An entry",
      link: "https://example.com",
      quest: "0x1",
    });
    clearDraft(["title", "link"]);

    const { result } = renderHook(() => useComposerDraft());
    expect(result.current).toEqual({ quest: "0x1" });
  });

  it("leaves nothing in storage once every field is forgotten", () => {
    updateDraft({ account: "0x0000000000000000000000000000000000000001" });
    clearDraft(["account"]);
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("reads what another tab left when the composer opens", () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ title: "From a tab" }));
    const { result } = renderHook(() => useComposerDraft());
    expect(result.current).toEqual({ title: "From a tab" });
  });

  it("drops what it doesn't know", () => {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ title: "Kept", script: "<b>dropped</b>" }),
    );
    const { result } = renderHook(() => useComposerDraft());
    expect(result.current).toEqual({ title: "Kept" });
  });

  it("reads a broken value as an empty draft", () => {
    localStorage.setItem(DRAFT_KEY, "{not json");
    expect(renderHook(() => useComposerDraft()).result.current).toEqual({});

    localStorage.setItem(DRAFT_KEY, JSON.stringify({ title: 42 }));
    expect(renderHook(() => useComposerDraft()).result.current).toEqual({});
  });
});
