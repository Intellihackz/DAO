import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { STAGE_LABEL } from "@intuition-box/core/dao/stage";
import {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@waveso/ui/autocomplete";
import { Dialog, DialogContent, DialogTitle } from "@waveso/ui/dialog";
import {
  ChartPie,
  Flag,
  Gem,
  Keyboard,
  LayoutGrid,
  Megaphone,
  Search,
  SquarePen,
  UserPlus,
  type LucideIcon,
} from "lucide-react";

import { useMediaQuery } from "@/lib/use-media-query";
import { useQuests } from "@/quests/use-quests";

import { COMMAND_MENU_EVENT } from "./command-menu-trigger";
import { Keys } from "./keys";
import {
  NAV_GROUPS,
  NAV_HELP,
  NAV_INBOX,
  NAV_PROFILE,
  type NavItem,
} from "./nav";
import { openShortcuts } from "./shortcuts-trigger";
import { useComposerHref } from "./use-composer-href";

/**
 * One line of the menu: what it does, and how it reads. Shaped `{ value,
 * label }`, so the autocomplete searches the label with no more setup.
 */
interface Command {
  value: string;
  label: string;
  icon: LucideIcon;
  /** Where it goes, or what it opens. */
  to: string | (() => void);
  /** Its shortcut, on the right. */
  keys?: readonly string[];
  /** A word on the right: a quest's stage. */
  hint?: string;
}

interface CommandGroup {
  value: string;
  items: Command[];
}

/** A page as a line of the menu. */
const goTo = ({ to, label, icon, keys }: NavItem): Command => ({
  value: `go-${to}`,
  label,
  to,
  icon,
  keys,
});

/** The view a member looks for by name: the quests waiting for support. */
const PROPOSALS: Command = {
  value: "go-proposals",
  label: "Quest proposals",
  to: "/quests?stage=proposed",
  icon: Megaphone,
};

/** The list of shortcuts, for whoever doesn't know its key yet. */
const SHORTCUTS: Command = {
  value: "shortcuts",
  label: "Keyboard shortcuts",
  to: openShortcuts,
  icon: Keyboard,
  keys: ["?"],
};

/** ⌘K on a Mac, Ctrl K elsewhere, even from a field. */
const isModK = (e: KeyboardEvent) =>
  e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey;

/**
 * The command menu, as Linear's: ⌘K anywhere, or Search in the menu, opens
 * it. Type to go to a page, create something in the composer, or find a
 * quest; the arrows move and Enter goes.
 */
export function CommandMenu() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { quests } = useQuests({ enabled: open });
  const isTouch = useMediaQuery("(pointer: coarse)");
  const pages: Command[] = [
    ...[NAV_INBOX, ...NAV_GROUPS.flatMap((group) => group.items)].map(goTo),
    PROPOSALS,
    ...[NAV_PROFILE, ...NAV_HELP].map(goTo),
    ...(isTouch ? [] : [SHORTCUTS]),
  ];
  const create: Command[] = [
    {
      value: "new-quest",
      label: "New quest proposal",
      to: useComposerHref("quest"),
      icon: SquarePen,
      keys: ["C"],
    },
    {
      value: "new-member",
      label: "Nominate someone",
      to: useComposerHref("member"),
      icon: UserPlus,
    },
    {
      value: "new-entry",
      label: "Submit an entry",
      to: useComposerHref("entry"),
      icon: Flag,
    },
    {
      value: "new-value",
      label: "Propose a value",
      to: useComposerHref("value"),
      icon: Gem,
    },
    {
      value: "new-budget",
      label: "Propose a budget line",
      to: useComposerHref("budget"),
      icon: ChartPie,
    },
  ];
  const groups: CommandGroup[] = [
    { value: "Go to", items: pages },
    { value: "Create", items: create },
    {
      value: "Quests",
      items: quests.map((q) => ({
        value: `quest-${q.id}`,
        label: q.title,
        to: `/quests/${q.id}`,
        icon: LayoutGrid,
        hint: STAGE_LABEL[q.stage],
      })),
    },
  ].filter((g) => g.items.length > 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isModK(e)) return;
      e.preventDefault();
      setOpen((was) => !was);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(COMMAND_MENU_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(COMMAND_MENU_EVENT, onOpen);
    };
  }, []);

  const go = (command: Command) => {
    setOpen(false);
    if (typeof command.to === "string") void navigate(command.to);
    else command.to();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogTitle className="sr-only">Go to, create or find</DialogTitle>
        <Autocomplete items={groups} inline open autoHighlight="always">
          <div className="flex items-center gap-2 border-b border-edge px-3">
            <Search aria-hidden className="size-4 shrink-0 text-muted" />
            <AutocompleteInput
              aria-label="Go to, create or find a quest"
              placeholder="Go to, create or find a quest…"
              className="h-12 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />
          </div>
          <AutocompleteEmpty className="flex py-6 empty:hidden">
            Nothing matches.
          </AutocompleteEmpty>
          <AutocompleteList className="max-h-96">
            {(group: CommandGroup) => (
              <AutocompleteGroup key={group.value} items={group.items}>
                <AutocompleteGroupLabel>{group.value}</AutocompleteGroupLabel>
                <AutocompleteCollection>
                  {(command: Command) => (
                    <AutocompleteItem
                      key={command.value}
                      value={command}
                      onClick={() => go(command)}
                      className="gap-3 py-2"
                    >
                      <command.icon
                        aria-hidden
                        className="size-4 shrink-0 text-muted"
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {command.label}
                      </span>
                      {command.hint && (
                        <span className="text-xs text-muted">
                          {command.hint}
                        </span>
                      )}
                      {!isTouch && command.keys && (
                        <span className="text-muted">
                          <Keys keys={command.keys} />
                        </span>
                      )}
                    </AutocompleteItem>
                  )}
                </AutocompleteCollection>
              </AutocompleteGroup>
            )}
          </AutocompleteList>
        </Autocomplete>
      </DialogContent>
    </Dialog>
  );
}
