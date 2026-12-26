import { Input, type InputProps } from "@waveso/ui/input";

import { cn } from "@/lib/misc";

import { cleanAmount } from "./amount";

export interface AmountInputProps extends Omit<
  InputProps,
  "type" | "inputMode" | "value" | "defaultValue" | "onChange" | "onValueChange"
> {
  /** The amount as typed, for `parseAmount`. */
  value: string;
  onValueChange: (value: string) => void;
}

/**
 * The field for an amount of TRUST, the same in every form. Only an amount
 * gets in: see `cleanAmount`. A number field would take "1e3", change under a
 * scrolling pointer, and read as empty while a decimal is half typed.
 */
export function AmountInput({
  value,
  onValueChange,
  className,
  ...props
}: AmountInputProps) {
  return (
    <Input
      {...props}
      inputMode="decimal"
      autoComplete="off"
      className={cn("tabular-nums", className)}
      value={value}
      onChange={(e) => {
        const amount = cleanAmount(e.target.value);
        if (amount !== null) onValueChange(amount);
      }}
    />
  );
}
