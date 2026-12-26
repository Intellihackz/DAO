import { useState } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { cleanAmount, parseAmount } from "./amount";
import { AmountInput } from "./amount-input";

describe("cleanAmount", () => {
  it.each([
    ["5", "5"],
    ["0.5", "0.5"],
    // half typed
    ["", ""],
    ["0.", "0."],
    [".5", ".5"],
    // pasted with a space, or grouped with them
    ["5 ", "5"],
    [" 5", "5"],
    ["1 000", "1000"],
    ["1\u202f000", "1000"],
    // the decimal key of a phone set to a comma region
    ["0,5", "0.5"],
    ["0,", "0."],
  ])("keeps “%s” as “%s”", (typed, kept) => {
    expect(cleanAmount(typed)).toBe(kept);
  });

  it.each(["abc", "1e3", "-5", "+5", "0x10", "1.2.3", "1,000.5"])(
    "refuses “%s”",
    (typed) => {
      expect(cleanAmount(typed)).toBeNull();
    },
  );
});

function Form() {
  const [amount, setAmount] = useState("2");
  return (
    <AmountInput
      aria-label="Your stake"
      value={amount}
      onValueChange={setAmount}
    />
  );
}

describe("AmountInput", () => {
  const field = () => screen.getByLabelText<HTMLInputElement>("Your stake");
  const type = (value: string) =>
    fireEvent.change(field(), { target: { value } });

  it("holds an amount the app can read, whatever the keyboard", () => {
    render(<Form />);
    type("0,5 ");
    expect(field().value).toBe("0.5");
    expect(parseAmount(field().value)).toEqual({
      wei: 5n * 10n ** 17n,
      problem: "",
    });
  });

  it("keeps the amount when something else is typed or pasted", () => {
    render(<Form />);
    type("2x");
    expect(field().value).toBe("2");
    type("five");
    expect(field().value).toBe("2");
  });
});
