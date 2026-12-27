import { useId, type ReactNode } from "react";
import { Link } from "react-router";

import { Card, CardContent, CardHeader } from "@waveso/ui/card";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/misc";

export interface TileProps {
  title: string;
  icon: LucideIcon;
  /** The page that has the whole of it. */
  to?: string;
  /** The same on another site. */
  href?: string;
  /** Across from the title: how fresh it is, or how it changed. */
  aside?: ReactNode;
  /** Both columns. */
  isWide?: boolean;
  children: ReactNode;
}

const TITLE_LINK =
  "rounded-sm underline-offset-4 hover:text-contrast hover:underline focus-visible:ring-3 focus-visible:ring-focus/50 focus-visible:outline-hidden";

/** One thing the home shows, with the way to the whole of it in its title. */
export function Tile({
  title,
  icon: Icon,
  to,
  href,
  aside,
  isWide = false,
  children,
}: TileProps) {
  const id = useId();
  return (
    <Card
      size="sm"
      render={<section aria-labelledby={id} />}
      className={cn("min-w-0 gap-3", isWide && "@xl:col-span-2")}
    >
      <CardHeader className="flex min-h-5 items-center gap-2 text-muted">
        <Icon aria-hidden className="size-4 shrink-0" />
        <h3 id={id} className="min-w-0 truncate font-medium">
          {to ? (
            <Link to={to} className={TITLE_LINK}>
              {title}
            </Link>
          ) : href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className={cn(TITLE_LINK, "inline-flex items-center gap-1")}
            >
              {title}
              <ArrowUpRight aria-hidden className="size-3.5" />
            </a>
          ) : (
            title
          )}
        </h3>
        {aside && <span className="ml-auto shrink-0 text-xs">{aside}</span>}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">{children}</CardContent>
    </Card>
  );
}

export interface FigureProps {
  /** The number a tile is about. */
  children: ReactNode;
  /** What it counts, under it. */
  label: ReactNode;
}

export function Figure({ children, label }: FigureProps) {
  return (
    <p>
      <span className="block text-2xl font-semibold tracking-tight text-contrast tabular-nums">
        {children}
      </span>
      <span className="block text-muted">{label}</span>
    </p>
  );
}
