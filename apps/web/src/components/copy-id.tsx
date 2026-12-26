import { useEffect, useState } from "react";

import { toast } from "@waveso/ui/toast";

import { shortAddress } from "./account";

export interface CopyIdProps {
  /** A term ID or an address, shown short. */
  value: string;
  /** What it is, "the quest’s ID". */
  what: string;
}

/** An ID one copies in full by pressing it. */
export function CopyId({ value, what }: CopyIdProps) {
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) return;
    const rest = setTimeout(() => setIsCopied(false), 1500);
    return () => clearTimeout(rest);
  }, [isCopied]);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
    } catch {
      // the browser keeps the clipboard to itself, or the page isn't secure
      toast.error("It couldn’t be copied");
    }
  };
  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={isCopied ? "Copied" : `Copy ${what}`}
      className="group inline-flex items-center gap-2 rounded-sm font-mono focus-visible:ring-3 focus-visible:ring-focus/50 focus-visible:outline-hidden"
    >
      {shortAddress(value)}
      <span className="font-sans text-xs text-muted group-hover:text-contrast">
        {isCopied ? "Copied" : "Copy"}
      </span>
    </button>
  );
}
