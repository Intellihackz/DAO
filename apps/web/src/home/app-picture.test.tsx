import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppPicture } from "./app-picture";

const show = (name: string, image?: string, isDao?: boolean) => {
  const { container } = render(
    <AppPicture name={name} image={image} isDao={isDao} className="size-8" />,
  );
  return { container, picture: container.querySelector("img") };
};

describe("The picture of an app", () => {
  it("is asked of the app’s own gateway, never of the site it came from", () => {
    expect(show("Sofia", "ipfs://QmPicture").picture?.src).toBe(
      "https://gateway.pinata.cloud/ipfs/QmPicture",
    );
  });

  it("is the first letter until it is in, and for good when it never is", () => {
    const { container, picture } = show("Sofia", "ipfs://QmPicture");
    expect(container.textContent).toBe("S");
    fireEvent.error(picture!);
    expect(container.textContent).toBe("S");
    fireEvent.load(picture!);
    expect(container.textContent).toBe("");
  });

  it("takes a sign of several characters as one letter", () => {
    expect(show("👁️ Intuit Battle").container.textContent).toBe("👁️");
    expect(show("élan").container.textContent).toBe("É");
  });

  it("is the DAO’s mark for the DAO, and for nobody who takes its name", () => {
    const dao = show("Intuition Box", undefined, true).container;
    expect(dao.querySelector("svg")).toBeTruthy();
    expect(dao.textContent).toBe("");
    const other = show("intuition.box").container;
    expect(other.querySelector("svg")).toBeNull();
    expect(other.textContent).toBe("I");
  });
});
