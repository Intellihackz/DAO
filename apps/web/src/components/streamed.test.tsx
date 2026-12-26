import { createRoutesStub } from "react-router";

import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Streamed } from "./streamed";

const open = async (read: Promise<string | null>) => {
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: () => (
        <>
          <h1>The page</h1>
          <Streamed read={read} fallback="Reading…">
            {(answer) => answer ?? "It couldn’t be read."}
          </Streamed>
        </>
      ),
      ErrorBoundary: () => "The whole page fell",
    },
  ]);
  const { container } = render(<Stub />);
  // the answer comes in after the page
  await act(async () => {
    await Promise.allSettled([read]);
  });
  return container.textContent;
};

describe("Streamed", () => {
  // React says what it caught
  beforeEach(() => void vi.spyOn(console, "error").mockReturnValue());
  afterEach(() => void vi.restoreAllMocks());

  it("shows what the server sends once it is in", async () => {
    expect(await open(Promise.resolve("$21,341"))).toBe("The page$21,341");
    expect(await open(Promise.resolve(null))).toBe(
      "The pageIt couldn’t be read.",
    );
  });

  it("holds its place until then", () => {
    const { container } = render(
      <Streamed read={new Promise<null>(() => {})} fallback="Reading…">
        {() => "in"}
      </Streamed>,
    );
    expect(container.textContent).toBe("Reading…");
  });

  it("costs its own part alone when the connection goes before it came", async () => {
    expect(await open(Promise.reject(new Error("Server Timeout")))).toBe(
      "The pageIt couldn’t be read.",
    );
  });
});
