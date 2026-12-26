import { ItemProperty } from "@/components/item-page";

import { ClaimPage } from "./claim-page";
import { SignalAmount } from "./signal-amount";
import { useBudgetLines } from "./use-claim-items";

export interface BudgetLinePageProps {
  /** The line's atom, by its term ID. */
  id: string;
  userAddress?: string;
}

/** One budget line, with the part of the budget its support asks for. */
export function BudgetLinePage({ id, userAddress }: BudgetLinePageProps) {
  const { items, claims, isLoading, error } = useBudgetLines(userAddress);
  const line = items.find((item) => item.id === id);
  return (
    <ClaimPage
      kind="budgetLine"
      item={line}
      claims={claims}
      isLoading={isLoading}
      hasError={!!error}
      userAddress={userAddress}
      properties={
        line && (
          <ItemProperty label="Asks for">
            <SignalAmount signal={line.signal} />
            <span className="block text-muted">
              A signal to the signers, not a transfer
            </span>
          </ItemProperty>
        )
      }
    />
  );
}
