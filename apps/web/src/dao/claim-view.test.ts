import type { TripleWithPositions } from "@intuition-box/core/intuition/queries";
import { describe, expect, it } from "vitest";

import { claimItems } from "./claim-view";

const ETHER = 10n ** 18n;
const PROPOSER = "0x00000000000000000000000000000000000000Aa";

/** A claim as the list query returns it, with what each side holds, in TRUST. */
const claim = (
  claimId: string,
  item: string | null,
  forTrust: number,
  againstTrust = 0,
) =>
  ({
    term_id: claimId,
    created_at: "2026-12-13T00:00:00Z",
    creator_id: PROPOSER,
    subject: item && {
      term_id: item,
      label: `The name of ${item}`,
      value: { thing: { description: `${item}, described` } },
    },
    term: {
      vaults: [
        {
          total_assets: (BigInt(forTrust) * ETHER).toString(),
          position_count: 2,
        },
      ],
    },
    counter_term: {
      vaults: [
        {
          total_assets: (BigInt(againstTrust) * ETHER).toString(),
          // a stake has a holder
          position_count: againstTrust > 0 ? 1 : 0,
        },
      ],
    },
    positions: [],
    counter_positions: [],
    // only the fields an item reads
  }) as unknown as TripleWithPositions;

describe("claimItems", () => {
  it("reads what a claim is about, its stakes and who proposed it", () => {
    expect(claimItems([claim("0xc1", "0xa", 3, 1)])).toEqual([
      {
        id: "0xa",
        claimId: "0xc1",
        title: "The name of 0xa",
        description: "0xa, described",
        stage: "proposed",
        createdAt: "2026-12-13T00:00:00Z",
        startDate: "",
        endDate: "",
        proposer: PROPOSER,
        support: {
          for: 3n * ETHER,
          against: 1n * ETHER,
          backers: 3,
          mine: null,
        },
      },
    ]);
  });

  it("lists an item claimed twice once, by the claim that comes first", () => {
    const items = claimItems([
      claim("0xc1", "0xa", 3),
      claim("0xc2", "0xa", 1),
      claim("0xc3", "0xb", 1),
    ]);
    expect(items.map((item) => item.claimId)).toEqual(["0xc1", "0xc3"]);
  });

  it("leaves out a claim whose item the graph hasn't read yet", () => {
    expect(claimItems([claim("0xc1", null, 1)])).toEqual([]);
  });
});
