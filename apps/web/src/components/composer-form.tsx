import {
  useEffect,
  useId,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";

import { Triple, type TripleProps } from "@intuition-box/ui/triple";
import { Kbd } from "@waveso/ui/kbd";
import { Switch } from "@waveso/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@waveso/ui/tooltip";

import { useShortcutLabel } from "@/lib/use-shortcut-label";

import { useComposerContext, type Published } from "./composer-context";
import type { DraftField } from "./composer-draft";
import { SubmitButton, TxError } from "./forms";

export interface ComposerFormProps {
  /** The content type's own fields. */
  children: ReactNode;
  /** Whether the fields are ready to publish. */
  valid: boolean;
  /** The claim publishing makes, as its three atoms. */
  claim: TripleProps;
  /** How it goes on-chain, said before anything is signed: the transactions, the stake. */
  plan: string;
  /** The button's words, "Publish the proposal". */
  submitLabel: string;
  /** The draft's fields this form fills, forgotten once it is published. */
  fields: readonly DraftField[];
  /** Signs and sends every transaction, then says what was made. */
  publish: () => Promise<Published>;
}

/**
 * The frame every content type's form shares in the composer: its fields,
 * then the claim publishing makes and how, "Create another" and the button.
 * ⌘↵ (Ctrl Enter) publishes from any field, as in Linear.
 */
export function ComposerForm({
  children,
  valid,
  claim,
  plan,
  submitLabel,
  fields,
  publish,
}: ComposerFormProps) {
  const composer = useComposerContext();
  const shortcut = useShortcutLabel("Enter");
  const busy = composer.state.kind === "busy";
  const form = useRef<HTMLFormElement>(null);
  const createAnotherId = useId();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    // without a wallet the button connects one, whatever the fields hold
    if (busy || (composer.authenticated && !valid)) return;
    composer.publish(publish, fields);
  };

  // ⌘↵ (Ctrl Enter) from any of the form's fields. Enter alone doesn't
  // publish, as in Linear, since publishing asks the wallet to pay
  useEffect(() => {
    const element = form.current;
    if (!element) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      if (e.metaKey || e.ctrlKey) {
        e.preventDefault();
        element.requestSubmit();
      } else if (e.target instanceof HTMLInputElement) {
        // a field's Enter would submit the form; a list in the field has had it already
        e.preventDefault();
      }
    };
    element.addEventListener("keydown", handleKeyDown);
    return () => element.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <form ref={form} onSubmit={handleSubmit} className="space-y-5">
      {children}
      {composer.state.kind === "error" && (
        <TxError message={composer.state.message} />
      )}
      <div className="space-y-4 border-t border-edge pt-4">
        <div className="space-y-2 text-xs leading-relaxed text-muted">
          <p>
            <span className="sr-only">Publishes </span>
            <Triple {...claim} />
          </p>
          <p>{plan}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Switch
              id={createAnotherId}
              size="sm"
              checked={composer.createAnother}
              onCheckedChange={composer.setCreateAnother}
            />
            <label htmlFor={createAnotherId} className="text-sm text-muted">
              Create another
            </label>
          </div>
          <Tooltip>
            <TooltipTrigger>
              <SubmitButton
                busy={busy}
                authenticated={composer.authenticated}
                disabled={composer.authenticated && !valid}
              >
                {submitLabel}
              </SubmitButton>
            </TooltipTrigger>
            <TooltipContent hidden={!shortcut || !composer.authenticated}>
              {submitLabel} <Kbd>{shortcut}</Kbd>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </form>
  );
}
