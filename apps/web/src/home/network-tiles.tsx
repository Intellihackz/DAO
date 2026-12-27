import type { ReactNode } from "react";

import type { CalendarEvent } from "@intuition-box/core/community/calendar";
import { INTUITION } from "@intuition-box/core/intuition/network";
import type { PulseDay } from "@intuition-box/core/intuition/pulse";
import { Skeleton } from "@waveso/ui/skeleton";
import {
  Activity,
  Blocks,
  CalendarDays,
  ChartLine,
  GitMerge,
  MessagesSquare,
} from "lucide-react";
import { formatEther } from "viem";

import { accountName, shortAddress } from "@/components/account";
import { Streamed } from "@/components/streamed";
import {
  BLOG_URL,
  CALENDAR_URL,
  DAO_X_URL,
  DISCORD_URL,
  GITHUB_ORG_URL,
  INTUITION_X_URL,
} from "@/lib/constants";
import { relativeTime, timeAgo } from "@/lib/relative-time";
import { useNow } from "@/lib/use-now";

import { AppPicture } from "./app-picture";
import { DayBars } from "./day-bars";
import { PriceLine } from "./price-line";
import { shortTrust } from "./short-trust";
import { StakeWords } from "./stake-words";
import { Figure, Tile } from "./tile";
import type { Community } from "./types";
import { useBuiltApps, useLatestStakes, usePulse } from "./use-network";

const count = (n: number) => n.toLocaleString("en-US");
const compact = (n: number) =>
  n.toLocaleString("en-US", {
    notation: "compact",
    maximumSignificantDigits: 3,
  });

const EXTERNAL_ROW =
  "-mx-2 flex items-center gap-2.5 rounded-md px-2 py-1.5 motion-color hover:bg-highlighted focus-visible:ring-3 focus-visible:ring-focus/50 focus-visible:outline-hidden";

const dayLabel = ({ day }: PulseDay) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

/** How much is staked on the network, day by day, and what was staked on last. */
export function StakesTile() {
  const { data, error } = usePulse();
  const [last] = useLatestStakes().data ?? [];
  const now = useNow(30_000);
  return (
    <Tile title="Stakes on the network" icon={Activity} isWide>
      {error ? (
        <p className="text-muted">The network couldn’t be read.</p>
      ) : !data ? (
        <Skeleton className="h-28 rounded-md" />
      ) : (
        <div className="grid gap-x-8 gap-y-4 @xl:grid-cols-2">
          <div className="flex min-h-28 flex-col">
            <DayBars days={data.days} label="Stakes each day for two weeks">
              {(day, isToday) => (
                <Figure label={isToday ? "so far today" : dayLabel(day)}>
                  {count(day.stakes)}
                </Figure>
              )}
            </DayBars>
          </div>
          <dl className="grid grid-cols-2 content-between gap-x-4 gap-y-3">
            {[
              { name: "Accounts", value: count(data.accounts) },
              { name: "Active in 24 hours", value: count(data.active) },
              { name: "Atoms", value: count(data.atoms) },
              { name: "Claims", value: count(data.claims) },
              {
                name: "Staked in all",
                value: `${compact(Number(formatEther(data.staked)))} ${INTUITION.currencySymbol}`,
              },
            ].map(({ name, value }) => (
              <div key={name}>
                <dt className="text-xs text-muted">{name}</dt>
                <dd className="font-medium text-contrast tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {last && (
        <p className="mt-4 flex items-baseline justify-between gap-3 border-t border-edge pt-3 text-muted">
          <span className="line-clamp-1">
            <span className="font-medium text-contrast">
              {accountName(last.label) ?? shortAddress(last.account)}
            </span>{" "}
            <StakeWords stake={last} />
          </span>
          <time dateTime={last.at} className="shrink-0 text-xs">
            {timeAgo(new Date(last.at), now)}
          </time>
        </p>
      )}
    </Tile>
  );
}

/** Whether TRUST has a price on the network in use: testnet's has none. */
const hasPrice = () => INTUITION.key === "mainnet";

/** The price of TRUST over three months. */
export function PriceTile() {
  const { data, error } = usePulse();
  if (!hasPrice() || (data && data.prices.length < 2)) return null;
  const first = data?.prices[0].usd ?? 1;
  return (
    <Tile
      title="TRUST"
      icon={ChartLine}
      href="https://www.coingecko.com/en/coins/intuition"
    >
      {error ? (
        <p className="text-muted">The price couldn’t be read.</p>
      ) : !data ? (
        <Skeleton className="h-28 rounded-md" />
      ) : (
        <div className="flex min-h-28 flex-1 flex-col">
          <PriceLine
            prices={data.prices}
            label={`The price of TRUST over three months, $${data.prices.at(-1)?.usd.toFixed(4)} now`}
          >
            {({ usd, at }, isLast) => (
              <Figure
                label={
                  isLast
                    ? `${usd >= first ? "Up" : "Down"} ${Math.abs(((usd - first) / first) * 100).toFixed(0)}% in three months`
                    : new Date(at).toLocaleDateString("en-US", {
                        day: "numeric",
                        month: "long",
                      })
                }
              >
                ${usd.toFixed(4)}
              </Figure>
            )}
          </PriceLine>
        </div>
      )}
    </Tile>
  );
}

const APPS_SHOWN = 6;

/** The apps built on Intuition, by what people stake on them. */
export function AppsTile() {
  const { data, error } = useBuiltApps(14);
  // nobody tags an app on testnet
  if (data?.length === 0) return null;
  return (
    <Tile title="Built on Intuition" icon={Blocks} isWide>
      {error ? (
        <p className="text-muted">The apps couldn’t be read.</p>
      ) : !data ? (
        <Skeleton className="h-32 rounded-md" />
      ) : (
        <ul className="-my-1.5 grid gap-x-8 @xl:grid-cols-2">
          {data.slice(0, APPS_SHOWN).map((app) => {
            const row = (
              <>
                <AppPicture
                  name={app.name}
                  image={app.image}
                  isDao={app.isDao}
                  className="size-8"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-contrast">
                    {app.name}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {shortTrust(app.staked)} from {app.backers}{" "}
                    {app.backers === 1 ? "account" : "accounts"}
                  </span>
                </span>
              </>
            );
            return (
              <li key={app.id}>
                {app.url ? (
                  <a
                    href={app.url}
                    target="_blank"
                    rel="noreferrer"
                    title={app.description}
                    className={EXTERNAL_ROW}
                  >
                    {row}
                  </a>
                ) : (
                  <span className="flex items-center gap-2.5 py-1.5">
                    {row}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Tile>
  );
}

export interface CommunityProps {
  community: Promise<Community | null>;
}

const NOTHING_READ: Community = {
  events: null,
  articles: null,
  shipped: null,
  crowd: null,
};

/** A tile told from what the server reads elsewhere, once it has. */
function Read({
  community,
  children,
}: CommunityProps & { children: (community: Community) => ReactNode }) {
  return (
    <Streamed
      read={community}
      fallback={<Skeleton className="h-28 rounded-md" />}
    >
      {(read) => children(read ?? NOTHING_READ)}
    </Streamed>
  );
}

const Unread = ({ what }: { what: string }) => (
  <p className="text-muted">{what} couldn’t be read just now.</p>
);

/** The community's calls and events to come. */
export function EventsTile({ community }: CommunityProps) {
  return (
    <Tile title="Coming up" icon={CalendarDays} href={CALENDAR_URL}>
      <Read community={community}>
        {({ events }) =>
          events ? <Events events={events} /> : <Unread what="The calendar" />
        }
      </Read>
    </Tile>
  );
}

/** When something is for whoever looks. A whole day is the same day everywhere: it starts at one's own midnight. */
function whenIs({ start, end, isAllDay }: CalendarEvent) {
  const here = (iso: string) => {
    const at = new Date(iso);
    return isAllDay
      ? new Date(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate())
      : at;
  };
  return { starts: here(start), ends: here(end) };
}

function Events({ events }: { events: readonly CalendarEvent[] }) {
  // one that ends on a page left open goes
  const now = useNow(60_000);
  const toCome = events
    .map((event) => ({ ...event, ...whenIs(event) }))
    .filter(({ ends }) => ends.getTime() > now);
  if (toCome.length === 0)
    return <p className="text-muted">Nothing is planned yet.</p>;
  return (
    <ul className="space-y-3">
      {toCome.slice(0, 3).map(({ id, title, url, start, starts, isAllDay }) => {
        const hour = starts.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        });
        const isOn = starts.getTime() <= now;
        return (
          <li key={id} className="flex gap-3">
            <span
              aria-hidden
              className="grid size-10 shrink-0 content-center rounded-md border border-edge text-center"
            >
              <span className="text-xs leading-none text-muted">
                {starts.toLocaleDateString("en-US", { month: "short" })}
              </span>
              <span className="mt-0.5 leading-none font-semibold text-contrast tabular-nums">
                {starts.getDate()}
              </span>
            </span>
            <span className="min-w-0">
              <a
                href={url ?? DISCORD_URL}
                target="_blank"
                rel="noreferrer"
                className="line-clamp-1 rounded-sm font-medium text-contrast underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-focus/50 focus-visible:outline-hidden"
              >
                {title}
              </a>
              <time
                dateTime={isAllDay ? start.slice(0, 10) : start}
                className="block text-xs text-muted"
              >
                {isOn ? "on now" : relativeTime(new Date(now), starts)}
                {!isAllDay && (isOn ? `, since ${hour}` : `, ${hour}`)}
              </time>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** What people changed in the community's apps, once it is in. */
export function ShippedTile({ community }: CommunityProps) {
  const now = useNow(60_000);
  return (
    <Tile
      title="Just shipped"
      icon={GitMerge}
      href={GITHUB_ORG_URL}
      // where TRUST has no price, a tile is missing beside the others
      isWide={!hasPrice()}
    >
      <Read community={community}>
        {({ shipped }) =>
          !shipped ? (
            <Unread what="GitHub" />
          ) : shipped.length === 0 ? (
            <p className="text-muted">Nothing yet.</p>
          ) : (
            <ul className="space-y-3">
              {shipped.slice(0, 3).map((change) => (
                <li key={change.id}>
                  <a
                    href={change.url}
                    target="_blank"
                    rel="noreferrer"
                    className="line-clamp-1 rounded-sm font-medium text-contrast underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-focus/50 focus-visible:outline-hidden"
                  >
                    {change.title}
                  </a>
                  <span className="block text-xs text-muted">
                    {change.app}, by {change.by},{" "}
                    <time dateTime={change.at}>
                      {timeAgo(new Date(change.at), now)}
                    </time>
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </Read>
    </Tile>
  );
}

/** Where people talk, and what is written. */
export function TalkTile({ community }: CommunityProps) {
  return (
    <Tile title="Where people talk" icon={MessagesSquare}>
      <Read community={community}>
        {({ crowd, articles }) => (
          <>
            {crowd ? (
              <Figure label={`online on Discord, of ${count(crowd.members)}`}>
                {count(crowd.online)}
              </Figure>
            ) : (
              <Unread what="Discord" />
            )}
            {articles?.[0] && (
              <p className="mt-3 text-muted">
                Last on the blog,{" "}
                <a
                  href={articles[0].url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-contrast underline-offset-4 hover:underline"
                >
                  {articles[0].title}
                </a>
              </p>
            )}
            <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4">
              {[
                { name: "Discord", url: DISCORD_URL },
                { name: "The DAO on X", url: DAO_X_URL },
                { name: "Intuition on X", url: INTUITION_X_URL },
                { name: "Blog", url: BLOG_URL },
              ].map(({ name, url }) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-sm text-muted underline-offset-4 hover:text-contrast hover:underline focus-visible:ring-3 focus-visible:ring-focus/50 focus-visible:outline-hidden"
                  >
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </Read>
    </Tile>
  );
}
