// @vitest-environment node
import { describe, expect, it } from "vitest";

import { readAllPages } from "./pages";

const SIZE = 10;

/** An indexer that holds `count` rows and returns `SIZE` of them at most, with the offsets it was asked for. */
const indexer = (count: number) => {
  const offsets: number[] = [];
  const rows = Array.from({ length: count }, (_, i) => `row-${i}`);
  return {
    offsets,
    read: () =>
      readAllPages(
        async (_query, variables) => {
          const offset = Number(variables.offset);
          offsets.push(offset);
          return rows.slice(
            offset,
            offset + Math.min(Number(variables.limit), SIZE),
          );
        },
        "query",
        { where: "all" },
        {
          size: SIZE,
          // the fake above returns the list itself
          parse: (data) => data as string[],
          keyOf: (row) => row,
        },
      ),
  };
};

describe("readAllPages", () => {
  it("asks once when the rows fit in a page", async () => {
    const few = indexer(3);
    expect(await few.read()).toEqual(["row-0", "row-1", "row-2"]);
    expect(few.offsets).toEqual([0]);
    const none = indexer(0);
    expect(await none.read()).toEqual([]);
    expect(none.offsets).toEqual([0]);
  });

  it.each([10, 11, 29, 30, 31, 200])(
    "returns each of %i rows once, in their order",
    async (count) => {
      const rows = await indexer(count).read();
      expect(rows).toHaveLength(count);
      expect(new Set(rows).size).toBe(count);
      expect(rows[0]).toBe("row-0");
      expect(rows.at(-1)).toBe(`row-${count - 1}`);
    },
  );

  it("asks for more pages together as the list goes on, eight at most", async () => {
    const long = indexer(200);
    await long.read();
    // 1, then 2, then 4, then 8, then 8 more to find the end
    expect(long.offsets).toHaveLength(23);
    expect(long.offsets).toEqual(
      Array.from({ length: 23 }, (_, i) => i * SIZE),
    );
  });

  it("keeps a row once when another one came in while it paged", async () => {
    let rows = Array.from({ length: 15 }, (_, i) => `row-${i}`);
    const read = await readAllPages(
      async (_query, variables) => {
        const offset = Number(variables.offset);
        const page = rows.slice(offset, offset + SIZE);
        if (offset === 0) rows = ["new", ...rows];
        return page;
      },
      "query",
      {},
      { size: SIZE, parse: (data) => data as string[], keyOf: (row) => row },
    );
    expect(read).toEqual(Array.from({ length: 15 }, (_, i) => `row-${i}`));
  });

  it("fails when a page does, rather than return what it has", async () => {
    await expect(
      readAllPages(
        async (_query, variables) => {
          if (Number(variables.offset) > 0) throw new Error("429");
          return Array.from({ length: SIZE }, (_, i) => `row-${i}`);
        },
        "query",
        {},
        { size: SIZE, parse: (data) => data as string[], keyOf: (row) => row },
      ),
    ).rejects.toThrow("429");
  });
});
