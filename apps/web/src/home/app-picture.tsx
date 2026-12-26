import { MEMBER_ORGS } from "@intuition-box/core/quests/constants";
import { Logomark } from "@intuition-box/ui/brand";

import { cn } from "@/lib/misc";

export interface AppPictureProps {
  name: string;
  image?: string;
  /** Its size. */
  className: string;
}

const FRAME = "block shrink-0 rounded-md border border-edge";

/** An app by its picture, or by its first letter when it has none that is safe to show. The DAO has its mark. */
export function AppPicture({ name, image, className }: AppPictureProps) {
  if (image)
    return (
      <img
        src={image}
        alt=""
        loading="lazy"
        className={cn(FRAME, "bg-secondary object-cover", className)}
      />
    );
  return (
    <span
      aria-hidden
      className={cn(
        FRAME,
        "grid place-items-center bg-secondary font-semibold text-muted",
        className,
      )}
    >
      {MEMBER_ORGS.includes(name) ? (
        <Logomark size={18} className="text-contrast" />
      ) : (
        name[0]?.toUpperCase()
      )}
    </span>
  );
}
