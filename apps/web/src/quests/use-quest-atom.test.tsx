import type { ReactNode } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQuestAtom, useQuests } from "./use-quests";

const ID = `0x${"1c".repeat(32)}`;
const OTHER = `0x${"2d".repeat(32)}`;
const thing = {
  description: "Test the website with someone new to it.",
  url: "https://example.com/brief",
};
/** An atom as the indexer gives it to `query`: it reads what is pinned, its name with the rest, a little later. */
const quest = (query: string, id: string, label: string | null) => ({
  term_id: id,
  label,
  image: null,
  data: "ipfs://bafkreiquest",
  ...(query.includes("thing {") && { value: label ? { thing } : null }),
  as_subject_triples: [],
});

/** What the indexer is asked, by the name of the query, and the atom it then has. */
const asked = vi.fn<(name: string) => void>();
let label: string | null;
/** Gives the quest its name, to whoever follows it. */
let follows: ((label: string) => void) | undefined;
vi.mock("@intuition-box/core/intuition/graphql", () => ({
  gqlRequest: (query: string, variables: { termId?: string }) => {
    asked(/query (\w+)/.exec(query)?.[1] ?? "");
    return Promise.resolve(
      variables.termId
        ? { atom: quest(query, variables.termId, label) }
        : {
            triples: [
              { term_id: "0x1", subject: quest(query, ID, "From the list") },
            ],
          },
    );
  },
  gqlSubscribe: (
    query: string,
    _: object,
    { next }: { next: (data: object) => void },
  ) => {
    if (query.includes("GetAtom"))
      follows = (named) => next({ atom: quest(query, ID, named) });
    return () => {};
  },
  toLiveSubscriptions: (query: string) => [{ query, variables: {} }],
}));
vi.mock("@/intuition/multivault", () => ({ useCurveId: () => "1" }));

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const list = async () => {
  const { result, unmount } = renderHook(() => useQuests(), { wrapper });
  await waitFor(() => expect(result.current.quests).toHaveLength(1));
  asked.mockClear();
  return unmount;
};

/** Any site asked besides the indexer. */
const elsewhere = vi.fn<typeof fetch>();

beforeEach(() => {
  client = new QueryClient();
  asked.mockClear();
  label = "Read on its own";
  follows = undefined;
  elsewhere.mockReset();
  vi.stubGlobal("fetch", elsewhere);
});
afterEach(() => vi.unstubAllGlobals());

describe("useQuestAtom", () => {
  it("has a quest of the list at once, with nothing more to read", async () => {
    await list();
    const { result } = renderHook(() => useQuestAtom(ID), { wrapper });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.atom?.label).toBe("From the list");
    expect(asked).not.toHaveBeenCalled();
  });

  it("shows what an old list had, and reads it again", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const leave = await list();
    leave();
    vi.setSystemTime(Date.now() + 60_000);
    const { result } = renderHook(() => useQuestAtom(ID), { wrapper });
    expect(result.current.atom?.label).toBe("From the list");
    await waitFor(() =>
      expect(result.current.atom?.label).toBe("Read on its own"),
    );
    vi.useRealTimers();
  });

  it("reads a quest the list doesn't have", async () => {
    await list();
    const { result } = renderHook(() => useQuestAtom(OTHER), { wrapper });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() =>
      expect(result.current.atom?.label).toBe("Read on its own"),
    );
    expect(asked.mock.calls).toEqual([["GetAtom"]]);
  });

  it("has what to do and the brief with the quest, from no other site", async () => {
    const { result } = renderHook(() => useQuests(), { wrapper });
    await waitFor(() =>
      expect(result.current.quests[0]?.description).toBe(thing.description),
    );
    const listed = renderHook(() => useQuestAtom(ID), { wrapper });
    expect(listed.result.current.atom?.value?.thing).toEqual(thing);
    const alone = renderHook(() => useQuestAtom(OTHER), { wrapper });
    await waitFor(() =>
      expect(alone.result.current.atom?.value?.thing).toEqual(thing),
    );
    expect(elsewhere).not.toHaveBeenCalled();
  });

  it("gets the name and the brief of a quest just published as the indexer reads them", async () => {
    label = null;
    const { result } = renderHook(() => useQuestAtom(ID, { live: true }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.atom).toBeTruthy());
    expect(result.current.atom?.value).toBeNull();
    act(() => follows?.("Just published"));
    await waitFor(() =>
      expect(result.current.atom?.label).toBe("Just published"),
    );
    expect(result.current.atom?.value?.thing?.url).toBe(thing.url);
  });
});
