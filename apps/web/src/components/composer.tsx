import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@waveso/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@waveso/ui/select";
import { toast } from "@waveso/ui/toast";

import { ProposeClaimForm } from "@/dao/propose-claim-form";
import { refreshAfterTx } from "@/intuition/indexer";
import { singleKeyOf } from "@/lib/single-keys";
import { NominateForm } from "@/members/nominate-form";
import { ProposeQuestForm } from "@/quests/propose-quest-form";
import { SubmitEntry } from "@/quests/submit-entry";

import { announcePublished } from "./announce-published";
import {
  ComposerContext,
  type ComposerContextValue,
  type Published,
} from "./composer-context";
import { clearDraft } from "./composer-draft";
import {
  COMPOSER_PARAM as PARAM,
  COMPOSER_QUEST_PARAM as QUEST_PARAM,
  type ComposerType,
} from "./use-composer-href";
import { txErrorMessage, useTxAction } from "./use-tx-action";

const TYPES: { value: ComposerType; label: string }[] = [
  { value: "quest", label: "Quest proposal" },
  { value: "member", label: "Nomination" },
  { value: "entry", label: "Entry" },
  { value: "value", label: "Value" },
  { value: "budget", label: "Budget line" },
];

const isComposerType = (value: unknown): value is ComposerType =>
  TYPES.some((t) => t.value === value);

/**
 * Where the typing goes when the composer opens: its first field, as in
 * Linear. On a touchscreen Base UI decides, so the keyboard waits for a tap.
 */
const firstField = (body: HTMLElement | null) =>
  window.matchMedia("(pointer: coarse)").matches ||
  (body?.querySelector<HTMLElement>("input:not([type=hidden]), textarea") ??
    true);

/**
 * The one editor that creates everything the DAO has: a quest proposal, a
 * nomination, an entry, a value, a budget line. It opens over the current
 * page from `?new=<type>`, so the New button, a link in Discord and `C` all
 * open it, and the browser's back button closes it. Picking another type
 * swaps the form, and what was typed stays in the draft. A publish runs here,
 * not in the form, so closing the composer while the wallet signs loses
 * nothing.
 */
export function Composer() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const open = params.get(PARAM);
  const type = isComposerType(open) ? open : null;
  const quest = params.get(QUEST_PARAM) ?? undefined;
  const { state, run, authenticated, reset } = useTxAction();
  const [createAnother, setCreateAnother] = useState(false);
  const body = useRef<HTMLDivElement>(null);

  // a failure belongs to its attempt: closing or picking another type forgets it
  const [shownType, setShownType] = useState(type);
  if (shownType !== type) {
    setShownType(type);
    if (state.kind === "error") reset();
  }

  // what a publish that ends later reads: whether the composer is still open, and the switch
  const latest = useRef({ open: false, createAnother: false });
  useEffect(() => {
    latest.current = { open: type !== null, createAnother };
  });

  const show = (next: ComposerType | null) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (next) p.set(PARAM, next);
        else {
          p.delete(PARAM);
          p.delete(QUEST_PARAM);
        }
        return p;
      },
      // switching type replaces the entry; opening and closing add one, so back closes
      { replace: !!type && !!next, preventScrollReset: true },
    );

  // `C` opens it from anywhere, as in Linear
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (singleKeyOf(e) !== "c") return;
      e.preventDefault();
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          p.set(PARAM, "quest");
          return p;
        },
        { preventScrollReset: true },
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setParams]);

  const publish: ComposerContextValue["publish"] = (make, fields) =>
    void run(async () => {
      let made: Published;
      try {
        made = await make();
      } catch (err) {
        // closed while it ran: the composer can't say it, so a notice does
        if (!latest.current.open) {
          toast.error("Not published", { description: txErrorMessage(err) });
        }
        throw err;
      }
      clearDraft(fields);
      if (latest.current.open && !latest.current.createAnother) show(null);
      // the link waits for the graph, which shows the item a few seconds later
      void announcePublished(refreshAfterTx(queryClient, made.hashes), {
        title: made.title,
        description: made.description,
        action: {
          label: made.action,
          onClick: () => void navigate(made.href),
        },
      });
    });

  return (
    <Dialog open={type !== null} onOpenChange={(next) => !next && show(null)}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-xl"
        initialFocus={() => firstField(body.current)}
      >
        <DialogHeader className="flex-row items-center gap-3">
          {/* the picker is beside it, not the close button */}
          <DialogTitle className="pe-0">New</DialogTitle>
          <Select
            items={TYPES}
            value={type}
            disabled={state.kind === "busy"}
            onValueChange={(next) => {
              if (isComposerType(next)) show(next);
            }}
          >
            <SelectTrigger size="sm" aria-label="What to create">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </DialogHeader>
        <ComposerContext
          value={{
            state,
            authenticated,
            createAnother,
            setCreateAnother,
            publish,
          }}
        >
          <div ref={body}>
            {type === "quest" && <ProposeQuestForm />}
            {type === "member" && <NominateForm />}
            {type === "entry" && <SubmitEntry key={quest} questId={quest} />}
            {type === "value" && <ProposeClaimForm key="value" kind="value" />}
            {type === "budget" && (
              <ProposeClaimForm key="budget" kind="budgetLine" />
            )}
          </div>
        </ComposerContext>
      </DialogContent>
    </Dialog>
  );
}
