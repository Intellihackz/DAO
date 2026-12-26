import { createContext, useContext } from "react";

import type { InboxLine, InboxQuest } from "@intuition-box/core/dao/inbox";

/** The visitor's inbox, the same for the page and for the count in the menu. */
export interface Inbox {
  /** Whose it is; undefined with no wallet. */
  wallet?: string;
  /** The newest first; undefined while it is read. */
  lines?: readonly InboxLine[];
  /** The quests its lines may name. */
  quests: readonly InboxQuest[];
  /** Why there is nothing to show. */
  error: Error | null;
  unread: number;
  isUnread: (line: InboxLine) => boolean;
  markRead: (lines: readonly InboxLine[]) => void;
}

const NO_INBOX: Inbox = {
  quests: [],
  error: null,
  unread: 0,
  isUnread: () => false,
  markRead: () => {},
};

export const InboxContext = createContext<Inbox>(NO_INBOX);

export const useInbox = () => useContext(InboxContext);
