import type { AnchorHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";

import { buttonVariants, type ButtonProps } from "@waveso/ui/button";

import { cn } from "@/lib/misc";

type ButtonLook = Pick<ButtonProps, "variant" | "size">;

/** To a page of the app. */
export interface PageButtonLinkProps extends LinkProps, ButtonLook {
  href?: undefined;
}

/** To another site, in a new tab. */
export interface SiteButtonLinkProps
  extends AnchorHTMLAttributes<HTMLAnchorElement>, ButtonLook {
  href: string;
  to?: undefined;
}

export type ButtonLinkProps = PageButtonLinkProps | SiteButtonLinkProps;

/**
 * A link that looks like a button. Wave UI's `Button` would announce a link as
 * a button, so the link takes the button's classes, merged as `Button` merges
 * them: left as they come, two border colors or two radii stand side by side
 * and the wrong one can win.
 *
 * Another site's address stays on a plain `<a>`: it may come from the graph,
 * where anyone writes, and React Router's `Link` throws on a malformed one.
 */
export function ButtonLink({
  variant,
  size,
  className,
  children,
  ...link
}: ButtonLinkProps) {
  const look = cn(buttonVariants({ variant, size }), className);
  if (link.href !== undefined)
    return (
      <a target="_blank" rel="noreferrer" {...link} className={look}>
        {children}
      </a>
    );
  return (
    <Link {...link} className={look}>
      {children}
    </Link>
  );
}
