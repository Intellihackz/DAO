import { useState } from "react";
import { MemoryRouter, useLocation } from "react-router";

import { act, fireEvent, render, screen, within } from "@testing-library/react";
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
  return (
    <>
      <Sky scenes={SCENES} height={height} onHeight={setHeight} />
      <output>{useLocation().pathname}</output>
    </>
  );
}
/** Where a link led. */
const address = () => screen.getByRole("status").textContent;
const open = () =>
  render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
/** What the map says above it. */
const caption = () =>
  screen.getByRole("region", { name: "Where you stand" }).querySelector("p")
    ?.textContent;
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
    expect(caption()).toMatch(/^zet\.trust, trusts, saulo\.trust$/);
    fireEvent.pointerLeave(zet);
    expect(caption()).toBe("1 person vouches for you.");
    fireEvent.focus(zet);
    expect(caption()).toMatch(/trusts/);
    // going up lets go of it
    fireEvent.click(screen.getByRole("button", { name: "Intuition" }));
    expect(caption()).toBe("Each dot is someone who staked.");
  });

  it("tells who doesn’t see it why something is there, with its name", () => {
    open();
    const ana = screen.getByRole("link", { name: "ana.eth" });
    const why = (link: HTMLElement) =>
      document.getElementById(link.getAttribute("aria-describedby") ?? "")
        ?.textContent;
    expect(why(ana)).toBe("follows saulo.trust");
    fireEvent.click(screen.getByRole("button", { name: "The DAO" }));
    expect(why(screen.getByRole("link", { name: "Openness" }))).toBe(
      "Openness leads",
    );
  });

  it("keeps the names it has no room for on a phone, for who doesn’t see them", () => {
    open();
    const { className } = within(
      screen.getByRole("link", { name: "ana.eth" }),
    ).getByText("ana.eth");
    expect(className).toContain("@max-md:sr-only");
    expect(className).not.toContain("hidden");
  });

  it("says why at the first tap, and opens at the next", () => {
    open();
    const zet = screen.getByRole("link", { name: "zet.trust" });
    /** What a finger does, in the order a browser says it. */
    const tap = (link: HTMLElement) => {
      const finger = { pointerType: "touch" };
      fireEvent.pointerEnter(link, finger);
      fireEvent.pointerDown(link, finger);
      fireEvent.pointerUp(link, finger);
      fireEvent.pointerLeave(link, finger);
      act(() => link.focus());
      fireEvent.click(link, { detail: 1 });
    };
    tap(zet);
    expect(caption()).toMatch(/^zet\.trust, trusts/);
    expect(address()).toBe("/");
    tap(screen.getByRole("link", { name: "ana.eth" }));
    expect(caption()).toMatch(/^ana\.eth, follows/);
    expect(address()).toBe("/");
    tap(screen.getByRole("link", { name: "ana.eth" }));
    expect(address()).toBe(`/members/${ANA}`);
  });

  it("opens at once with a mouse, and with a key, even after a finger slid over it", () => {
    open();
    const [zet, ana] = ["zet.trust", "ana.eth"].map((name) =>
      screen.getByRole("link", { name }),
    );
    fireEvent.pointerEnter(zet, { pointerType: "mouse" });
    fireEvent.pointerDown(zet, { pointerType: "mouse" });
    fireEvent.click(zet, { detail: 1 });
    expect(address()).toBe(`/members/${ZET}`);
    fireEvent.pointerDown(ana, { pointerType: "touch" });
    fireEvent.pointerCancel(ana, { pointerType: "touch" });
    // Enter
    fireEvent.click(ana, { detail: 0 });
    expect(address()).toBe(`/members/${ANA}`);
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
    expect(caption()).toMatch(/follows/);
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
    expect(caption()).toMatch(/follows/);
    rerender(you(SCENES[0].bodies.slice(0, 1)));
    expect(caption()).toBe("1 person vouches for you.");
  });

  it("opens an app on its own site, and says a few words where there is no claim", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Intuition" }));
    const sofia = screen.getByRole("link", { name: /Sofia/ });
    expect(sofia.getAttribute("target")).toBe("_blank");
    fireEvent.click(screen.getByRole("button", { name: "The DAO" }));
    fireEvent.focus(screen.getByRole("link", { name: "Openness" }));
    expect(caption()).toBe("Openness leads");
  });
});
