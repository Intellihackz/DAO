import { useId } from "react";

import { Button } from "@waveso/ui/button";
import { X } from "lucide-react";

import { AmountInput } from "@/components/amount-input";

import type { SupportedCurrency } from "./types";

interface CurrencyToggleProps {
  /** TRUST / tTRUST (no USD conversion: TRUST has no on-chain price feed here) */
  currency: SupportedCurrency;
  ethAmount: string;
  setEthAmount: (value: string) => void;
  /** Shares are set, of a total that can't be read. */
  isAmountMissing: boolean;
  totalAbsoluteValue: number;
  resetAllSliders: () => void;
}

export const CurrencyToggle = ({
  currency,
  ethAmount,
  setEthAmount,
  isAmountMissing,
  totalAbsoluteValue,
  resetAllSliders,
}: CurrencyToggleProps) => {
  const id = useId();

  return (
    <div className="grid w-full grid-cols-1 gap-4 @2xl:grid-cols-2 @2xl:gap-8">
      <div className="flex min-w-0 items-center gap-2 rounded-lg border border-line p-4">
        <label htmlFor={id} className="text-sm text-contrast">
          Your total stake,
          <br className="hidden sm:block" /> split across this list
        </label>
        <div className="ml-auto w-27.5 min-w-0 shrink sm:w-30">
          <AmountInput
            id={id}
            value={ethAmount}
            onValueChange={setEthAmount}
            aria-invalid={isAmountMissing}
            className="h-8 border-line bg-transparent text-contrast"
          />
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-lg border border-edge bg-secondary px-3 py-1">
          <span className="text-sm font-bold text-primary">{currency}</span>
        </div>
      </div>

      <div className="flex min-h-17.5 min-w-0 items-center gap-2 rounded-lg border border-line p-4">
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="shrink-0 text-sm whitespace-nowrap text-contrast">
              Total stakes placed
            </div>
            <div className="shrink-0 text-sm whitespace-nowrap text-contrast">
              {totalAbsoluteValue}/100%
            </div>
          </div>
          <div className="h-2 w-full shrink-0 overflow-hidden rounded-xs bg-secondary">
            <div
              className="h-full bg-primary transition-all duration-(--duration-lg)"
              style={{ width: `${totalAbsoluteValue}%` }}
            />
          </div>
        </div>
        {totalAbsoluteValue > 0 && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={resetAllSliders}
            aria-label="Reset all votes"
            className="ml-2 shrink-0"
          >
            <X aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
};
