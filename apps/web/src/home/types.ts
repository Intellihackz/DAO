import type { Article } from "@intuition-box/core/community/articles";
import type { CalendarEvent } from "@intuition-box/core/community/calendar";
import type { DiscordCrowd } from "@intuition-box/core/community/discord";
import type { Shipped } from "@intuition-box/core/community/shipped";
import type { MonthlyFlow } from "@intuition-box/core/treasury/transfers";

/** What goes on around the DAO, as the server last read it. Null is what couldn't be read. */
export interface Community {
  events: CalendarEvent[] | null;
  articles: Article[] | null;
  shipped: Shipped[] | null;
  crowd: DiscordCrowd | null;
}

/** What the home shows of the treasury. */
export interface HomeTreasury {
  totalUsd: number;
  /** The latest month first; empty when the transfers couldn't be read. */
  flows: MonthlyFlow[];
}
