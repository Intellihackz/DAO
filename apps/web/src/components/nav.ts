import {
  BookOpen,
  ChartPie,
  CircleUserRound,
  Gem,
  House,
  Inbox,
  Landmark,
  LayoutGrid,
  Link2,
  Rocket,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";

/** A page, as the sidebar and the command menu name it. */
export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** The shortcut that goes there: G, then a letter of its own. */
  keys?: readonly string[];
  /** Where this item is the current page, when that is more than its own URL and the ones under it. */
  current?: (path: string) => boolean;
  /** A call to action stands apart from the pages: tinted, or outlined. */
  tone?: "accent" | "outline";
  /** The link leaves the app's shell: it wears an arrow. */
  leaves?: boolean;
}

/** What happened to what is the visitor's: first in the menu, above the DAO's pages. */
export const NAV_INBOX: NavItem = {
  to: "/inbox",
  label: "Inbox",
  icon: Inbox,
  keys: ["G", "I"],
};

/** The DAO's pages, by what a member comes for. */
export const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Overview",
    items: [
      {
        to: "/",
        label: "Home",
        icon: House,
        keys: ["G", "H"],
        current: (path) => path === "/",
      },
      { to: "/activity", label: "Activity", icon: Zap, keys: ["G", "A"] },
    ],
  },
  {
    label: "Vote",
    items: [
      { to: "/quests", label: "Quests", icon: LayoutGrid, keys: ["G", "Q"] },
      { to: "/values", label: "Values", icon: Gem, keys: ["G", "V"] },
    ],
  },
  {
    label: "People",
    items: [
      { to: "/members", label: "Members", icon: Users, keys: ["G", "M"] },
      {
        to: "/delegations",
        label: "Delegations",
        icon: Link2,
        keys: ["G", "D"],
      },
    ],
  },
  {
    label: "Money",
    items: [
      { to: "/treasury", label: "Treasury", icon: Landmark, keys: ["G", "T"] },
      { to: "/budget", label: "Budget", icon: ChartPie, keys: ["G", "B"] },
    ],
  },
];

/** The visitor's own page: a card in the sidebar, a line in the command menu. */
export const NAV_PROFILE: NavItem = {
  to: "/profile",
  label: "Profile",
  icon: CircleUserRound,
  keys: ["G", "P"],
};

/** Help, at the foot of the sidebar. */
export const NAV_HELP: NavItem[] = [
  { to: "/onboarding", label: "Get started", icon: Rocket, tone: "accent" },
  // laid out by Fumadocs, outside the app's shell
  { to: "/docs", label: "Docs", icon: BookOpen, tone: "outline", leaves: true },
];
