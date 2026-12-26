import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@waveso/ui/dialog";
import { Switch } from "@waveso/ui/switch";

import { setSingleKeys, singleKeyOf, useSingleKeys } from "@/lib/single-keys";
import { useShortcutLabel } from "@/lib/use-shortcut-label";

import { openCommandMenu } from "./command-menu-trigger";
import { Keys } from "./keys";
import { NAV_GROUPS, NAV_INBOX, NAV_PROFILE } from "./nav";
import { SHORTCUTS_EVENT } from "./shortcuts-trigger";
import { viewSearch } from "./use-view-keys";

/** How long after G its letter still counts. */
const GO_MS = 1500;

/** The pages G and a letter go to. */
const PAGES = [
  NAV_INBOX,
  ...NAV_GROUPS.flatMap((group) => group.items),
  NAV_PROFILE,
];

const pageOf = (letter: string) =>
  PAGES.find(({ keys }) => keys?.[1]?.toLowerCase() === letter);

/**
 * The keyboard, as in Linear: G and a letter go to a page, `/` searches, and
 * `?` lists every shortcut of the app. The other ones are answered by what
 * they act on, the composer, the command menu and the views.
 */
export function Shortcuts() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  /** When G was pressed, if it was the last key. */
  const goSince = useRef(-Infinity);

  const handleKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const key = singleKeyOf(e);
    const now = performance.now();
    const page = now - goSince.current < GO_MS ? pageOf(key) : undefined;
    goSince.current = key === "g" ? now : -Infinity;
    if (page) void navigate(page.to);
    else if (key === "?") setOpen(true);
    // a view answers it itself, with its own search
    else if (key === "/" && !viewSearch()) openCommandMenu();
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => handleKeyDown(e);
    const handleOpen = () => setOpen(true);
    window.addEventListener("keydown", handleKey);
    window.addEventListener(SHORTCUTS_EVENT, handleOpen);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener(SHORTCUTS_EVENT, handleOpen);
    };
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        ref={list}
        // on the switch, Space would turn the keys off
        initialFocus={list}
        className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
        </DialogHeader>
        <ShortcutList />
        <SingleKeysSwitch />
      </DialogContent>
    </Dialog>
  );
}

/** A shortcut with ⌘ or Ctrl, which this device names its own way once the page has loaded. */
const keysOf = (label: string | null) => (label ? [label] : []);

function ShortcutList() {
  const search = keysOf(useShortcutLabel("K"));
  const menu = keysOf(useShortcutLabel("B"));
  const publish = keysOf(useShortcutLabel("Enter"));
  return (
    <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
      <div className="space-y-6">
        <ShortcutGroup title="Anywhere">
          <Shortcut label="Search" keys={search} />
          <Shortcut label="New proposal" keys={["C"]} />
          <Shortcut label="Show or hide the menu" keys={menu} />
          <Shortcut label="Close what is open" keys={["Esc"]} />
          <Shortcut label="Keyboard shortcuts" keys={["?"]} />
        </ShortcutGroup>
        <ShortcutGroup title="In a list">
          <Shortcut label="Search the list" keys={["/"]} />
          <Shortcut label="Next item" keys={["J"]} />
          <Shortcut label="Previous item" keys={["K"]} />
          <Shortcut label="Peek at the item" keys={["Space"]} />
          <Shortcut label="Open the item" keys={["Enter"]} />
        </ShortcutGroup>
      </div>
      <div className="space-y-6">
        <ShortcutGroup title="Go to">
          {PAGES.map(({ to, label, keys }) => (
            <Shortcut key={to} label={label} keys={keys ?? []} />
          ))}
        </ShortcutGroup>
        <ShortcutGroup title="In the composer">
          <Shortcut label="Publish" keys={publish} />
        </ShortcutGroup>
      </div>
    </div>
  );
}

interface ShortcutGroupProps {
  title: string;
  children: ReactNode;
}

function ShortcutGroup({ title, children }: ShortcutGroupProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="text-sm font-medium text-contrast">
        {title}
      </h3>
      <dl className="mt-2 divide-y divide-line">{children}</dl>
    </section>
  );
}

interface ShortcutProps {
  label: string;
  keys: readonly string[];
}

/** One line of the list: what it does, then its keys. */
function Shortcut({ label, keys }: ShortcutProps) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4 text-sm text-muted">
      <dt>{label}</dt>
      <dd>
        <Keys keys={keys} />
      </dd>
    </div>
  );
}

/** The way to do without the shortcuts that are a letter or a sign alone. */
function SingleKeysSwitch() {
  const isOn = useSingleKeys();
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 border-t border-edge pt-4 text-sm">
      <div>
        <label htmlFor={id} className="font-medium text-contrast">
          Single-key shortcuts
        </label>
        <p id={`${id}-why`} className="text-muted">
          Turn them off if letters get pressed by accident, as with voice
          control.
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-why`}
        checked={isOn}
        onCheckedChange={setSingleKeys}
      />
    </div>
  );
}
