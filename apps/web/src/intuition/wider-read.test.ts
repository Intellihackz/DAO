import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { widerRead } from "./wider-read";

const KIND = ["names"];
const cache = (...reads: Array<[ids: unknown, data: string, at: number]>) => {
  const client = new QueryClient();
  for (const [ids, data, updatedAt] of reads)
    client.setQueryData([...KIND, ids], data, { updatedAt });
  return client;
};

describe("widerRead", () => {
  it("finds the latest read that asked for every ID, and when it was", () => {
    const client = cache(
      ["0xa,0xb,0xc", "old", 1],
      ["0xa,0xb", "new", 2],
      ["0xa,0xd", "another", 3],
    );
    expect(widerRead(client, KIND, ["0xa", "0xb"])).toEqual({
      data: "new",
      readAt: 2,
    });
  });

  it("reads a key that lists its IDs as well as one that joins them", () => {
    const client = cache([["0xa", "0xb"], "listed", 1]);
    expect(widerRead(client, KIND, ["0xb"])?.data).toBe("listed");
  });

  it("finds nothing when one ID is missing, or none is asked for", () => {
    const client = cache(["0xa,0xb", "read", 1]);
    expect(widerRead(client, KIND, ["0xa", "0xz"])).toBeUndefined();
    expect(widerRead(client, KIND, [])).toBeUndefined();
    expect(widerRead(client, ["others"], ["0xa"])).toBeUndefined();
  });
});
