import { useId, useState, type FormEvent } from "react";

import type { AtomWithTriples } from "@intuition-box/core/intuition/queries";
import { DEFAULT_REWARD } from "@intuition-box/core/quests/constants";
import {
  isCalendarDay,
  nextFreeWeek,
  utcDayOf,
  weekFrom,
  type QuestDays,
} from "@intuition-box/core/quests/quest-days";
import { utcDayEnd, utcDayStart } from "@intuition-box/core/quests/schedule";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@waveso/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@waveso/ui/collapsible";
import { Input } from "@waveso/ui/input";
import { ChevronDown } from "lucide-react";
import type { Hex } from "viem";

import { fmtTrust } from "@/components/amount";
import { announcePublished } from "@/components/announce-published";
import { Field, SubmitButton, TxError } from "@/components/forms";
import { useTxAction } from "@/components/use-tx-action";
import { refreshAfterTx } from "@/intuition/indexer";
import { useProtocolConfig } from "@/intuition/multivault";
import { useNow } from "@/lib/use-now";

import { useQuestWrites } from "./ontology";
import { formatDays } from "./quest-dates";
import {
  cleanReward,
  formatReward,
  parseAmount,
  questReward,
  type QuestReward,
} from "./reward";
import { useIsAdmin } from "./use-is-admin";
import { useQuests } from "./use-quests";

/** Keeps the year of a date field to four digits. */
const LAST_DAY = "9999-12-31";

export interface ScheduleQuestProps {
  /** A proposal, with what admins have claimed about it. */
  quest: AtomWithTriples;
}

/**
 * An admin's decision on a proposal, in the panel of its page: the days it
 * runs and what it pays. Nobody else sees it.
 */
export function ScheduleQuest({ quest }: ScheduleQuestProps) {
  const { isAdmin } = useIsAdmin();
  // the form reads every quest to find a free week, so not before it is opened
  const [hasOpened, setHasOpened] = useState(false);
  if (!isAdmin) return null;
  return (
    <Collapsible
      onOpenChange={(isOpen) => {
        if (isOpen) setHasOpened(true);
      }}
    >
      <CollapsibleTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="group/schedule w-full"
          />
        }
      >
        Schedule this quest
        <ChevronDown
          aria-hidden
          className="transition-transform duration-(--duration-sm) group-data-panel-open/schedule:rotate-180"
        />
      </CollapsibleTrigger>
      {/* folded, it keeps what was typed and the wallet's progress */}
      <CollapsibleContent keepMounted>
        {hasOpened && <ScheduleForm quest={quest} />}
      </CollapsibleContent>
    </Collapsible>
  );
}

interface Problem {
  field: "start" | "end" | "reward" | "currency";
  message: string;
}

/** What is still wrong with a schedule, and in which field. */
function problemOf(
  { start, end }: QuestDays,
  reward: QuestReward | null,
  today: string,
): Problem | null {
  if (!isCalendarDay(start))
    return { field: "start", message: "Pick the first day." };
  if (!isCalendarDay(end))
    return { field: "end", message: "Pick the last day." };
  if (end < start)
    return {
      field: "end",
      message: "The last day can’t come before the first.",
    };
  if (end < today)
    return { field: "end", message: "The last day has already passed." };
  if (!reward || reward.amount <= 0)
    return { field: "reward", message: "Set a reward above 0." };
  if (!reward.unit)
    return {
      field: "currency",
      message: "Say what the reward is paid in, such as USDC.",
    };
  return null;
}

/**
 * The days and the reward, at the next free week and the usual reward until an
 * admin changes them. Publishes (quest, starts_on, date), (quest, ends_on,
 * date) and (quest, total cash prize, "250 USDC"); how the top three share it
 * comes from the members' votes.
 */
function ScheduleForm({ quest }: ScheduleQuestProps) {
  const id = useId();
  const problemId = `${id}-problem`;
  const { quests, isLoading, error } = useQuests();
  const { scheduleQuest, lastHash } = useQuestWrites();
  const queryClient = useQueryClient();
  const { state, run, authenticated } = useTxAction();
  const isBusy = state.kind === "busy";
  const [isIndexing, setIsIndexing] = useState(false);
  const now = new Date(useNow(60_000));

  const scheduled = quests.filter((q) => q.stage !== "proposed");
  const [picked, setPicked] = useState<QuestDays | null>(null);
  const isFinding = isLoading && !picked;
  const days =
    picked ??
    (isFinding
      ? { start: "", end: "" }
      : nextFreeWeek(
          scheduled.map((q) => new Date(q.endDate)),
          now,
        ));

  const [amount, setAmount] = useState(String(DEFAULT_REWARD.amount));
  const [ticker, setTicker] = useState(DEFAULT_REWARD.ticker);
  // a schedule stopped halfway may have set it: only one reward claim counts
  const claimedReward = questReward(quest.as_subject_triples);
  const reward = claimedReward ?? parseAmount(`${amount} ${ticker}`);

  const today = utcDayOf(now);
  const problem = isFinding ? null : problemOf(days, reward, today);
  const isReady = !isFinding && !problem;
  /** What every field shares, and says when it is the one to fix. */
  const fieldProps = (field: Problem["field"]) => ({
    id: `${id}-${field}`,
    disabled: isBusy,
    ...(problem?.field === field && {
      "aria-invalid": true,
      "aria-describedby": problemId,
    }),
  });
  const { first, last } = isReady
    ? formatDays(
        new Date(utcDayStart(days.start) * 1000),
        new Date(utcDayEnd(days.end) * 1000),
        { timeZone: "UTC", weekday: "short" },
      )
    : { first: "", last: "" };
  const clash =
    isReady &&
    scheduled.find(
      (q) =>
        utcDayOf(new Date(q.startDate)) <= days.end &&
        utcDayOf(new Date(q.endDate)) >= days.start,
    );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isBusy || (authenticated && (!isReady || !reward))) return;
    void run(async () => {
      try {
        // a quest's id is its atom's bytes32 term ID, a hex string
        await scheduleQuest(quest.term_id as Hex, {
          ...days,
          reward: claimedReward ? null : reward,
        });
      } catch (err) {
        // stopped halfway, the reward may be set: read it before another try
        void refreshAfterTx(queryClient, [lastHash()]);
        throw err;
      }
      setIsIndexing(true);
      // the page turns into the scheduled quest's once the graph has it
      await announcePublished(refreshAfterTx(queryClient, [lastHash()]), {
        title: "Quest scheduled",
        description: quest.label ?? "",
      });
      setIsIndexing(false);
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-4">
      <div className="grid grid-cols-2 gap-3">
        <Field id={`${id}-start`} label="Starts on">
          <Input
            {...fieldProps("start")}
            type="date"
            max={LAST_DAY}
            value={days.start}
            onChange={(e) => {
              const start = e.target.value;
              setPicked(
                isCalendarDay(start) ? weekFrom(start) : { ...days, start },
              );
            }}
            required
          />
        </Field>
        <Field id={`${id}-end`} label="Ends on">
          <Input
            {...fieldProps("end")}
            type="date"
            min={days.start}
            max={LAST_DAY}
            value={days.end}
            onChange={(e) => setPicked({ ...days, end: e.target.value })}
            required
          />
        </Field>
        {!claimedReward && (
          <>
            <Field id={`${id}-reward`} label="Reward">
              <Input
                {...fieldProps("reward")}
                inputMode="numeric"
                autoComplete="off"
                maxLength={12}
                value={amount}
                onChange={(e) => {
                  const next = cleanReward(e.target.value);
                  if (next !== null) setAmount(next);
                }}
              />
            </Field>
            <Field id={`${id}-currency`} label="Currency">
              <Input
                {...fieldProps("currency")}
                value={ticker}
                onChange={(e) =>
                  setTicker(e.target.value.replace(/\s/g, "").toUpperCase())
                }
                maxLength={10}
                autoComplete="off"
              />
            </Field>
          </>
        )}
      </div>
      <div className="space-y-2 text-xs leading-relaxed text-muted">
        {isFinding && <p>Finding the next free week…</p>}
        {problem && (
          <p id={problemId} className="text-warning">
            {problem.message}
          </p>
        )}
        {isReady && reward && (
          <>
            <p>
              Entries open {days.start > today ? `on ${first}` : "at once"} and
              close at the end of {last}, in UTC. The top three share{" "}
              {formatReward(reward)}
              {claimedReward && ", which an admin has already set"}.
            </p>
            {clash && (
              <p className="text-warning">
                “{clash.title}” runs on some of these days.
              </p>
            )}
            {error && (
              <p className="text-warning">
                The other quests couldn’t be read, so check that these days are
                free.
              </p>
            )}
            <ScheduleCost setsReward={!claimedReward} />
          </>
        )}
      </div>
      {state.kind === "error" && <TxError message={state.message} />}
      <SubmitButton
        busy={isBusy}
        busyLabel={isIndexing ? "Waiting for the graph…" : undefined}
        authenticated={authenticated}
        disabled={authenticated && !isReady}
        className="w-full"
      >
        Publish the schedule
      </SubmitButton>
    </form>
  );
}

/** What publishing costs at most, when none of it is on the graph yet. */
function ScheduleCost({ setsReward }: { setsReward: boolean }) {
  const { data: config } = useProtocolConfig();
  if (!config)
    return (
      <p>In up to four wallet transactions, with a small stake on each date.</p>
    );
  const { atomCost, tripleCost, minDeposit } = config;
  const dates = 2n * atomCost;
  const claims = (setsReward ? 3n : 2n) * tripleCost;
  const stakes = 2n * minDeposit;
  return (
    <p>
      You pay up to{" "}
      <span className="text-contrast">{fmtTrust(dates + claims + stakes)}</span>{" "}
      in four wallet transactions at most, with {fmtTrust(dates)} to create the
      dates, {fmtTrust(claims)} for the claims and {fmtTrust(stakes)} staked on
      the dates.
      {setsReward &&
        ` A reward no quest has offered before adds ${fmtTrust(atomCost)}.`}
    </p>
  );
}
