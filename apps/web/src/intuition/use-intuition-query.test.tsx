import type { ReactNode } from "react";

import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  askAgain,
  isForAnother,
  useIntuitionQuery,
} from "./use-intuition-query";

const request = vi.fn<() => Promise<string>>();
vi.mock("@intuition-box/core/intuition/graphql", () => ({
  gqlRequest: () => request(),
  gqlSubscribe: () => () => {},
  toLiveSubscriptions: () => [],
}));

const page = () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  /** A part of the page that reads the list. */
  return (options: {
    live?: boolean;
    isOwn?: boolean;
    enabled?: boolean;
    retry?: false;
  }) => ({
    ...renderHook(() => useIntuitionQuery<string>(["list"], "", {}, options), {
      wrapper,
    }),
    /** Reads it again, as after a transaction or once back online. */
    again: () =>
      act(async () => {
        await client.invalidateQueries();
        // the page is told in the next turn
        await new Promise((resolve) => setTimeout(resolve));
      }),
  });
};
const arrived = (part: { result: { current: { data?: string } } }) =>
  waitFor(() => expect(part.result.current.data).toBe("read"));

beforeEach(() => {
  request.mockReset().mockResolvedValue("read");
});
afterEach(() => onlineManager.setOnline(true));

describe("useIntuitionQuery", () => {
  it("reads once what another part of the page keeps live", async () => {
    const read = page();
    await arrived(read({ live: true }));
    await arrived(read({ live: true }));
    expect(request).toHaveBeenCalledOnce();
  });

  it("reads again what the visitor's wallet holds, kept live or not", async () => {
    const read = page();
    await arrived(read({ live: true, isOwn: true }));
    await arrived(read({ live: true, isOwn: true }));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("reads again what nothing keeps live", async () => {
    const read = page();
    await arrived(read({}));
    await arrived(read({}));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("reads again what a part of the page kept live before it left", async () => {
    const read = page();
    const first = read({ live: true });
    await arrived(first);
    first.unmount();
    await arrived(read({ live: true }));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("keeps what it read when reading again fails, and says no error", async () => {
    const part = page()({ retry: false });
    await arrived(part);
    request.mockRejectedValue(new Error("HTTP 503"));
    await part.again();
    expect(request).toHaveBeenCalledTimes(2);
    expect(part.result.current).toEqual({
      data: "read",
      isLoading: false,
      error: null,
    });
  });

  it("says the error of a first read, which leaves nothing to show", async () => {
    request.mockRejectedValue(new Error("HTTP 503"));
    const part = page()({ retry: false });
    await waitFor(() =>
      expect(part.result.current).toEqual({
        data: undefined,
        isLoading: false,
        error: new Error("HTTP 503"),
      }),
    );
    // the next one that works clears it
    request.mockResolvedValue("read");
    await part.again();
    await arrived(part);
    expect(part.result.current.error).toBeNull();
  });

  it("is still reading while there is no connection, and doesn't say that there is nothing", async () => {
    onlineManager.setOnline(false);
    const part = page()({});
    expect(part.result.current).toEqual({
      data: undefined,
      isLoading: true,
      error: null,
    });
    act(() => onlineManager.setOnline(true));
    await arrived(part);
    expect(part.result.current.isLoading).toBe(false);
  });

  it("isn't reading while it is off", () => {
    expect(page()({ enabled: false }).result.current.isLoading).toBe(false);
  });

  it("doesn't count on a part that only waits, as the command menu while it is closed", async () => {
    const read = page();
    read({ live: true, enabled: false });
    const first = read({ live: true });
    await arrived(first);
    first.unmount();
    await arrived(read({ live: true }));
    expect(request).toHaveBeenCalledTimes(2);
  });
});

describe("What couldn't be read (ADR 0184)", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  it("is asked again by itself, and the page stays as it is until it answers", async () => {
    request.mockRejectedValue(new Error("Failed to fetch"));
    const { result } = page()({ retry: false });
    await pass(10);
    const failed = {
      data: undefined,
      isLoading: false,
      error: expect.any(Error),
    };
    expect(result.current).toEqual(failed);
    await pass(19_900);
    expect(request).toHaveBeenCalledOnce();
    let answer: (value: string) => void = () => {};
    request.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    await pass(100);
    expect(request).toHaveBeenCalledTimes(2);
    // a skeleton now would come and go for as long as nothing answers
    expect(result.current).toEqual(failed);
    answer("read");
    await pass(10);
    expect(result.current).toEqual({
      data: "read",
      isLoading: false,
      error: null,
    });
    await pass(3_600_000);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("is asked for less often each time, and then every minute", () => {
    const wait = (errorUpdateCount: number) =>
      Number(askAgain()({ state: { status: "error", errorUpdateCount } })) /
      1_000;
    expect([1, 2, 3, 4, 40].map(wait)).toEqual([20, 40, 60, 60, 60]);
  });

  it("leaves what answered as it is, or to its own pace", () => {
    const answered = {
      state: { status: "success", errorUpdateCount: 3 },
    } as const;
    expect(askAgain()(answered)).toBe(false);
    expect(askAgain(60_000)(answered)).toBe(60_000);
  });
});

describe("A read for whoever is connected", () => {
  const NOBODY = "0x0000000000000000000000000000000000000000";
  const [ME, ALT] = ["0xMe", "0xAlt"];
  /** Reads an item for an account, each answer naming both, and none given until asked. */
  const reading = async (address: string, item = "a") => {
    const answers: Array<() => void> = [];
    request.mockImplementation(
      () => new Promise((resolve) => answers.push(() => resolve("read"))),
    );
    const client = new QueryClient();
    const part = renderHook(
      (props: { address: string; item: string }) => ({
        ...useIntuitionQuery<string>([props.item], "", {
          address: props.address,
        }),
      }),
      {
        initialProps: { address, item },
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        ),
      },
    );
    await act(async () => answers.shift()?.());
    await arrived(part);
    return part;
  };

  it("keeps what a visitor saw until it is read for the wallet they connect", async () => {
    const part = await reading(NOBODY);
    part.rerender({ address: ME, item: "a" });
    expect(part.result.current).toEqual({
      data: "read",
      isLoading: false,
      error: null,
    });
  });

  it.each([
    ["another account’s", ME, { address: ALT, item: "a" }],
    ["an account’s, once it left", ME, { address: NOBODY, item: "a" }],
    ["another item’s", NOBODY, { address: ME, item: "b" }],
  ])("never shows %s in its place", async (_, address, next) => {
    const part = await reading(address);
    part.rerender(next);
    expect(part.result.current).toMatchObject({
      data: undefined,
      isLoading: true,
    });
  });

  it.each([
    [NOBODY, false],
    [ME, false],
    [ALT, true],
  ])("tells whether one of %s is another’s", (holder, isIt) => {
    const last = { queryKey: ["intuition", "claims", { address: holder }] };
    expect(isForAnother(last, ME)).toBe(isIt);
    expect(isForAnother(undefined, ME)).toBe(false);
  });
});
