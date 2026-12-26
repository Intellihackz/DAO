import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";

import { render, screen } from "@testing-library/react";
import { Button, type ButtonProps } from "@waveso/ui/button";
import { describe, expect, it } from "vitest";

import { ButtonLink } from "./button-link";

const show = (children: ReactNode) =>
  render(<MemoryRouter>{children}</MemoryRouter>);

describe("ButtonLink", () => {
  it("leads to a page of the app, and says it is a link", () => {
    show(<ButtonLink to="/members">See the members</ButtonLink>);
    const link = screen.getByRole("link", { name: "See the members" });
    expect(link.getAttribute("href")).toBe("/members");
    expect(link.getAttribute("target")).toBeNull();
  });

  it("opens another site in a new tab", () => {
    show(<ButtonLink href="https://example.com/brief">Read it</ButtonLink>);
    const link = screen.getByRole("link", { name: "Read it" });
    expect(link.getAttribute("href")).toBe("https://example.com/brief");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noreferrer");
  });

  it.each<Pick<ButtonProps, "variant" | "size">>([
    {},
    { variant: "outline" },
    { variant: "outline", size: "xs" },
    { variant: "ghost", size: "sm" },
  ])("looks like the button with %o", (look) => {
    show(
      <>
        <ButtonLink to="/" {...look} className="mt-4">
          Link
        </ButtonLink>
        <Button {...look} className="mt-4">
          Button
        </Button>
      </>,
    );
    expect(screen.getByRole("link").className).toBe(
      screen.getByRole("button").className,
    );
  });

  it("shows a malformed address from the graph, rather than failing", () => {
    show(<ButtonLink href="https:example.com">Read it</ButtonLink>);
    expect(screen.getByRole("link").getAttribute("href")).toBe(
      "https:example.com",
    );
  });
});
