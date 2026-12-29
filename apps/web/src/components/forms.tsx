import type { ReactNode } from "react";

import { Button, type ButtonProps } from "@waveso/ui/button";
import { Spinner } from "@waveso/ui/spinner";

/** The forms' kit: labeled fields, the submit button and the error line. */

export interface FieldProps {
  id: string;
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}

export function Field({ id, label, hint, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-contrast">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted">{hint}</p>}
    </div>
  );
}

export interface SubmitButtonProps extends Omit<ButtonProps, "type"> {
  busy: boolean;
  authenticated: boolean;
  children: ReactNode;
  /** What the button says while busy; defaults to the wallet prompt, for actions the wallet signs. */
  busyLabel?: string;
}

/** The rest of its props reach the button, so a tooltip can wrap it. */
export function SubmitButton({
  busy,
  authenticated,
  children,
  disabled,
  busyLabel = "Confirm in your wallet…",
  ...props
}: SubmitButtonProps) {
  return (
    <Button {...props} type="submit" disabled={busy || disabled}>
      {/* the label says it is busy: the spinner only shows it */}
      {busy && <Spinner aria-hidden />}
      {busy
        ? busyLabel
        : authenticated
          ? children
          : "Connect wallet to continue"}
    </Button>
  );
}

export interface TxErrorProps {
  message: string;
}

/** Why it failed. A transaction hash is one long word, broken anywhere so the form keeps its width on a phone. */
export function TxError({ message }: TxErrorProps) {
  return (
    <p role="alert" className="text-sm wrap-anywhere text-danger">
      {message}
    </p>
  );
}
