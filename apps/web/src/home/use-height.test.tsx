import { useRef } from "react";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HEIGHTS } from "./sky-scenes";
import { heightId, useHeight } from "./use-height";

/** Where the browser was told to go. */
const went = vi.fn<(to: string) => void>();
/** What the browser does when the page changes size. */
let grow: () => void;
/** How far down each part starts, in px from the top of the page. */
const PARTS = { you: 300, dao: 1_200, intuition: 2_400 };
let y = 0;
const standIn = globalThis.ResizeObserver;

function Page({ isBeside = true }: { isBeside?: boolean }) {
  const sky = useRef<HTMLDivElement>(null);
  const { height, pick } = useHeight(sky);
  return (
    <>
      <div ref={sky} style={{ position: isBeside ? "sticky" : "static" }}>
        <output>{height}</output>
        {HEIGHTS.map((each) => (
          <button key={each} onClick={() => pick(each)}>
            {each}
          </button>
        ))}
      </div>
      {HEIGHTS.map((each) => (
        <section key={each} id={heightId(each)} />
      ))}
    </>
  );
}
const height = () => screen.getByRole("status").textContent;
const press = (name: string) => fireEvent.click(screen.getByText(name));
/** The page is at `to`, whoever brought it there. */
const scrollTo = (to: number) =>
  act(async () => {
    y = to;
    window.dispatchEvent(new Event("scroll"));
    await vi.advanceTimersByTimeAsync(20);
  });

beforeEach(() => {
  y = 0;
  went.mockReset();
  vi.useFakeTimers();
  vi.spyOn(window, "innerHeight", "get").mockReturnValue(800);
  vi.spyOn(window, "scrollY", "get").mockImplementation(() => y);
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
    4_000,
  );
  vi.spyOn(window, "scrollTo").mockImplementation(() => went("the top"));
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (
    this: Element,
  ) {
    went(this.id);
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const at = HEIGHTS.find((each) => heightId(each) === this.id);
      return DOMRect.fromRect({ y: at ? PARTS[at] - y : 0 });
    },
  );
  globalThis.ResizeObserver = class {
    constructor(callback: ResizeObserverCallback) {
      grow = () => callback([], this);
    }
    observe() {}
    unobserve() {}
    disconnect() {
      grow = () => {};
    }
  };
});
afterEach(() => {
  // the setup's stand-in can be replaced, not redefined
  globalThis.ResizeObserver = standIn;
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("The height one looks from", () => {
  it("follows the part one reads, and the last one at the end", async () => {
    render(<Page />);
    expect(height()).toBe("you");
    await scrollTo(900);
    expect(height()).toBe("dao");
    await scrollTo(3_200);
    expect(height()).toBe("intuition");
    await scrollTo(0);
    expect(height()).toBe("you");
  });

  it("goes to the part of a height one picks, past the others", async () => {
    render(<Page />);
    press("intuition");
    expect(height()).toBe("intuition");
    expect(went).toHaveBeenLastCalledWith("home-intuition");
    // on the way
    await scrollTo(900);
    expect(height()).toBe("intuition");
    press("you");
    expect(went).toHaveBeenLastCalledWith("the top");
  });

  it("stays on it while what loads on the way pushes it down", async () => {
    render(<Page />);
    press("intuition");
    went.mockReset();
    act(() => grow());
    expect(went.mock.calls).toEqual([["home-intuition"]]);
    // by then one is there, and it grows again
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    act(() => grow());
    expect(went).toHaveBeenCalledTimes(2);
    await scrollTo(2_000);
    expect(height()).toBe("intuition");
  });

  it("lets go as soon as one moves, with the wheel or with the scrollbar", async () => {
    render(<Page />);
    press("intuition");
    fireEvent.wheel(window);
    await scrollTo(900);
    expect(height()).toBe("dao");
    press("intuition");
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    went.mockReset();
    // the scrollbar says nothing but that the page moved
    await scrollTo(0);
    expect(height()).toBe("you");
    act(() => grow());
    expect(went).not.toHaveBeenCalled();
  });

  it("changes the map alone where it stands above the page, as on a phone", async () => {
    render(<Page isBeside={false} />);
    press("intuition");
    expect(height()).toBe("intuition");
    expect(went).not.toHaveBeenCalled();
    await scrollTo(900);
    expect(height()).toBe("intuition");
  });
});
