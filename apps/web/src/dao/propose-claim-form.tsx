import { useState, type FormEvent } from "react";

import {
  CLAIM_DESCRIPTION_MAX,
  CLAIM_NAME_MAX,
  claimDescriptionError,
  claimNameError,
  DAO_CLAIMS,
  DAO_LABEL,
  type DaoClaimKind,
} from "@intuition-box/core/dao/claims";
import { INTUITION } from "@intuition-box/core/intuition/network";
import { Triple } from "@intuition-box/ui/triple";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@waveso/ui/input";
import { Textarea } from "@waveso/ui/textarea";
import { formatEther, parseEther } from "viem";

import { Field, SubmitButton, TxError } from "@/components/forms";
import { useTxAction } from "@/components/use-tx-action";
import { refreshAfterTx } from "@/intuition/indexer";
import { useProtocolConfig } from "@/intuition/multivault";

import { useProposeClaim } from "./dao-claims";

/** Parses a TRUST amount; null when invalid. */
const toWei = (v: string) => {
  try {
    return v.trim() ? parseEther(v.trim()) : null;
  } catch {
    return null;
  }
};
const fmt = (wei: bigint) =>
  `${Number(formatEther(wei)).toLocaleString(undefined, { maximumFractionDigits: 6 })} ${INTUITION.currencySymbol}`;

/** The words of each form: what it asks, and an example of a good answer. */
const WORDS: Record<
  DaoClaimKind,
  {
    nameLabel: string;
    namePlaceholder: string;
    descriptionHint: string;
    descriptionPlaceholder: string;
    submit: string;
    done: string;
    page: string;
  }
> = {
  value: {
    nameLabel: "Value",
    namePlaceholder: "Open by default",
    descriptionHint:
      "What it means for Intuition Box, and what it changes in how we work.",
    descriptionPlaceholder:
      "We publish what we decide and what we spend, so anyone can check it and build on it.",
    submit: "Propose and stake",
    done: "Proposed",
    page: "values page",
  },
  budgetLine: {
    nameLabel: "Budget line",
    namePlaceholder: "Community events",
    descriptionHint:
      "What the money pays for, and who would be paid. The amount comes from the support each line gets.",
    descriptionPlaceholder:
      "Meetups and workshops run by members, paid on a report of what happened.",
    submit: "Propose and stake",
    done: "Proposed",
    page: "budget page",
  },
};

/**
 * Propose a value or a budget line: publishes (item, predicate, intuition.box)
 * and stakes FOR on it. Shown in the composer.
 */
export function ProposeClaimForm({ kind }: { kind: DaoClaimKind }) {
  const words = WORDS[kind];
  const propose = useProposeClaim(kind);
  const queryClient = useQueryClient();
  const { data: config } = useProtocolConfig();
  const { state, run, authenticated } = useTxAction();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("0.01");
  // errors show once a field was left or the form was sent, not while typing the first letter
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState<{
    name: string;
    created: boolean;
    stake: bigint;
  } | null>(null);
  const [syncing, setSyncing] = useState(false);

  const nameError = claimNameError(name);
  const descriptionError = claimDescriptionError(description);
  const stake = toWei(amount);
  const minDeposit = config?.minDeposit ?? 0n;
  const stakeError =
    stake === null
      ? "Enter an amount."
      : stake < minDeposit
        ? `At least ${fmt(minDeposit)}.`
        : "";
  const valid =
    !nameError && !descriptionError && !stakeError && stake !== null;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    void run(async () => {
      const res = await propose({ name, description }, stake);
      setDone({ name: name.trim(), created: res.created, stake });
      setName("");
      setDescription("");
      setTouched(false);
      setSyncing(true);
      try {
        await refreshAfterTx(queryClient, [res.hash]);
      } finally {
        setSyncing(false);
      }
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <p className="text-sm leading-relaxed text-muted">
        Publishes{" "}
        <Triple
          subject={DAO_CLAIMS[kind].noun}
          predicate={DAO_CLAIMS[kind].predicates[0]}
          object={DAO_LABEL}
          subjectIsKind
        />{" "}
        and stakes FOR on it. Anyone can then stake FOR or AGAINST it. If the
        same {DAO_CLAIMS[kind].noun} was already proposed with the same words,
        your stake is added to it.
      </p>
      <Field
        id={`${kind}-name`}
        label={words.nameLabel}
        hint={
          (touched && nameError) ||
          `A few words, at most ${CLAIM_NAME_MAX} characters.`
        }
      >
        <Input
          id={`${kind}-name`}
          value={name}
          maxLength={CLAIM_NAME_MAX}
          placeholder={words.namePlaceholder}
          onChange={(e) => {
            setName(e.target.value);
            setDone(null);
          }}
          onBlur={() => setTouched(true)}
          aria-invalid={touched && !!nameError}
        />
      </Field>
      <Field
        id={`${kind}-description`}
        label="What it means"
        hint={(touched && descriptionError) || words.descriptionHint}
      >
        <Textarea
          id={`${kind}-description`}
          rows={4}
          value={description}
          maxLength={CLAIM_DESCRIPTION_MAX}
          placeholder={words.descriptionPlaceholder}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => setTouched(true)}
          aria-invalid={touched && !!descriptionError}
        />
      </Field>
      <Field
        id={`${kind}-stake`}
        label={`Your FOR stake (${INTUITION.currencySymbol})`}
        hint={
          stakeError ||
          "Deposited on the FOR side of the claim. You can withdraw it later."
        }
      >
        <Input
          id={`${kind}-stake`}
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          className="max-w-48 tabular-nums"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-invalid={!!stakeError}
        />
      </Field>
      {config && stake !== null && !stakeError && (
        <p className="text-sm text-muted">
          You pay{" "}
          <span className="text-contrast">
            {fmt(config.atomCost + config.tripleCost + stake)}
          </span>{" "}
          in two transactions: {fmt(config.atomCost)} to create the{" "}
          {DAO_CLAIMS[kind].noun}, then the claim’s fee of{" "}
          {fmt(config.tripleCost)} and your stake. The first{" "}
          {DAO_CLAIMS[kind].noun} ever proposed also creates the words of the
          claim, {fmt(config.atomCost)} more for each.
        </p>
      )}
      {state.kind === "error" && <TxError message={state.message} />}
      {done && (
        <p className="text-sm text-primary">
          {done.created ? words.done : "Staked on"} “{done.name}” with{" "}
          {fmt(done.stake)} FOR.{" "}
          {syncing ? (
            <span className="text-muted">Updating the {words.page}…</span>
          ) : (
            `The ${words.page} is up to date.`
          )}
        </p>
      )}
      <SubmitButton
        busy={state.kind === "busy"}
        authenticated={authenticated}
        disabled={authenticated && touched && !valid}
      >
        {words.submit}
      </SubmitButton>
    </form>
  );
}
