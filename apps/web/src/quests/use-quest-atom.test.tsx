import type { ReactNode } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useQuestAtom, useQuests } from "./use-quests";

const ID = `0x${"1c".repeat(32)}`;
const OTHER = `0x${"2d".repeat(32)}`;
const quest = (id: string, label: string) => ({
  term_id: id,
  label,
  image: null,
  data: null,
  as_subject_triples: [],
});

/** What the indexer is asked, by the name of the query. */
const asked = vi.fn<(name: string) => void>();
vi.mock("@intuition-box/core/intuition/graphql", () => ({
  gqlRequest: (query: string, variables: { termId?: string }) => {
    asked(/query (\w+)/.exec(query)?.[1] ?? "");
    return Promise.resolve(
      variables.termId
        ? { atom: quest(variables.termId, "Read on its own") }
        : {
            triples: [{ term_id: "0x1", subject: quest(ID, "From the list") }],
          },
    );
  },
  gqlSubscribe: () => () => {},
  toLiveSubscriptions: () => [],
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

beforeEach(() => {
  client = new QueryClient();
  asked.mockClear();
});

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
});
