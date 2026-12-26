import { toast } from "@waveso/ui/toast";

export interface PublishedNotice {
  /** What was done, "Quest proposed". */
  title: string;
  /** What it was done to, shown with the action once the graph has it. */
  description: string;
  action?: { label: string; onClick: () => void };
}

/**
 * Says at once that something is on-chain, then what the graph shows of it a
 * few seconds later. Resolves once `indexed` settles, whatever came of it,
 * since the notice says that too.
 */
export const announcePublished = (
  indexed: Promise<void>,
  { title, description, action }: PublishedNotice,
): Promise<void> =>
  toast
    .promise(indexed, {
      loading: { title, description: "The graph is indexing it." },
      success: {
        title,
        description,
        actionProps: action && {
          children: action.label,
          onClick: action.onClick,
        },
      },
      error: { title, description: "The graph will show it in a moment." },
    })
    .catch(() => {});
