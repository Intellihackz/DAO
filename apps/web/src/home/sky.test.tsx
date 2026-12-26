import { useState } from "react";
import { MemoryRouter } from "react-router";

import { fireEvent, render, screen, within } from "@testing-library/react";
import { Gem } from "lucide-react";
import { describe, expect, it } from "vitest";

import { Sky } from "./sky";
import type { Height, Scene } from "./sky-scenes";

const ANA = "0x00000000000000000000000000000000000000cC";
const ME = "0x00000000000000000000000000000000000000Aa";
const ZET = "0x00000000000000000000000000000000000000bB";
const person = (address: string) =>
  ({ kind: "person", address, isMember: true }) as const;

const SCENES: Scene[] = [
  {
    height: "you",
    middle: { name: "saulo.trust", look: person(ME) },
    bodies: [
      {
        id: ZET,
        name: "zet.trust",
        look: person(ZET),
        ring: 1,
        claim: ["zet.trust", "trusts", "saulo.trust"],
        to: `/members/${ZET}`,
      },
      {
        id: ANA,
        name: "ana.eth",
        look: person(ANA),
        ring: 2,
        claim: ["ana.eth", "follows", "saulo.trust"],
        to: `/members/${ANA}`,
      },
    ],
    caption: "1 person vouches for you.",
  },
  {
    height: "dao",
    middle: { name: "intuition.box", look: { kind: "dao" } },
    from: ME,
    bodies: [
      { id: ME, name: "You", look: person(ME), ring: 1, to: `/members/${ME}` },
      {
        id: "0xa",
        name: "Openness",
        look: { kind: "item", icon: Gem },
        ring: 2,
        note: "Openness leads",
        to: "/values/0xa",
      },
    ],
    caption: "You’re one of 6 members.",
  },
  {
    height: "intuition",
    middle: { name: "Intuition", look: { kind: "network" } },
    from: "dao",
    bodies: [
      {
        id: "sofia",
        name: "Sofia",
        look: { kind: "app", name: "Sofia" },
        ring: 1,
        href: "https://sofia.example/",
      },
    ],
    stars: [ME, ZET],
    caption: "Each dot is someone who staked.",
  },
];

function Page() {
  const [height, setHeight] = useState<Height>("you");
  return <Sky scenes={SCENES} height={height} onHeight={setHeight} />;
}
const open = () =>
  render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
/** What is around someone, reachable or not. */
const around = (name: string) =>
  screen.getByRole("list", { name: `Around ${name}`, hidden: true });
const isReachable = (name: string) => !around(name).closest("[inert]");

describe("The sky", () => {
  it("shows one height at a time, and goes up to the next", () => {
    open();
    expect(screen.getByText("1 person vouches for you.")).toBeTruthy();
    expect(isReachable("saulo.trust")).toBe(true);
    expect(isReachable("intuition.box")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "The DAO" }));
    expect(screen.getByText("You’re one of 6 members.")).toBeTruthy();
    expect(isReachable("saulo.trust")).toBe(false);
    expect(isReachable("intuition.box")).toBe(true);
    // the one that is on stays on
    fireEvent.click(screen.getByRole("button", { name: "The DAO" }));
    expect(isReachable("intuition.box")).toBe(true);
  });

  it("sinks who was in the middle into their place among others", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "The DAO" }));
    const below = around("saulo.trust").parentElement;
    // the first of the inner ring is at its top
    expect(below?.style.transform).toMatch(
      /^translate\(0%, -22%\) scale\(0\.08/,
    );
    expect(around("intuition.box").parentElement?.style.transform).toBe(
      "translate(0%, 0%) scale(1)",
    );
  });

  it("says why something is there as one points at it or reaches it by key", () => {
    open();
    const zet = within(around("saulo.trust")).getByRole("link", {
      name: "zet.trust",
    });
    expect(zet.getAttribute("href")).toBe(`/members/${ZET}`);
    fireEvent.pointerEnter(zet);
    expect(screen.getByText("trusts")).toBeTruthy();
    expect(screen.queryByText("1 person vouches for you.")).toBeNull();
    fireEvent.pointerLeave(zet);
    expect(screen.getByText("1 person vouches for you.")).toBeTruthy();
    fireEvent.focus(zet);
    expect(screen.getByText("trusts")).toBeTruthy();
    // going up lets go of it
    fireEvent.click(screen.getByRole("button", { name: "Intuition" }));
    expect(screen.queryByText("trusts")).toBeNull();
    expect(screen.getByText("Each dot is someone who staked.")).toBeTruthy();
  });

  it("is one stop for the Tab key, and the arrows go around it", () => {
    open();
    const links = within(around("saulo.trust")).getAllByRole("link");
    const stops = () => links.map((link) => link.tabIndex);
    expect(stops()).toEqual([0, -1]);
    links[0].focus();
    fireEvent.keyDown(links[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(links[1]);
    // Shift and Tab come back to where one was
    expect(stops()).toEqual([-1, 0]);
    expect(screen.getByText("follows")).toBeTruthy();
    fireEvent.keyDown(links[1], { key: "ArrowDown" });
    expect(document.activeElement).toBe(links[0]);
    fireEvent.keyDown(links[0], { key: "ArrowLeft" });
    expect(document.activeElement).toBe(links[1]);
    fireEvent.keyDown(links[1], { key: "Enter" });
    expect(document.activeElement).toBe(links[1]);
  });

  it("stops saying why someone is there once they are gone", () => {
    const you = (bodies: Scene["bodies"]) => (
      <MemoryRouter>
        <Sky
          scenes={[{ ...SCENES[0], bodies }, ...SCENES.slice(1)]}
          height="you"
          onHeight={() => {}}
        />
      </MemoryRouter>
    );
    const { rerender } = render(you(SCENES[0].bodies));
    fireEvent.pointerEnter(screen.getByRole("link", { name: "ana.eth" }));
    expect(screen.getByText("follows")).toBeTruthy();
    rerender(you(SCENES[0].bodies.slice(0, 1)));
    expect(screen.queryByText("follows")).toBeNull();
    expect(screen.getByText("1 person vouches for you.")).toBeTruthy();
  });

  it("opens an app on its own site, and says a few words where there is no claim", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Intuition" }));
    const sofia = screen.getByRole("link", { name: /Sofia/ });
    expect(sofia.getAttribute("target")).toBe("_blank");
    fireEvent.click(screen.getByRole("button", { name: "The DAO" }));
    fireEvent.focus(screen.getByRole("link", { name: "Openness" }));
    expect(screen.getByText("Openness leads")).toBeTruthy();
  });
});
