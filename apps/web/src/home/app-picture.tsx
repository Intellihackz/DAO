import { useState } from "react";

import { Logomark } from "@intuition-box/ui/brand";

import { cn } from "@/lib/misc";
import { ipfsToGatewayUrl } from "@/quests/use-quests";

export interface AppPictureProps {
  name: string;
  /** `ipfs://`, when it has one that is safe to show. */
  image?: string;
  /** Whether it is the DAO, which has its mark. Never told by the name: anyone can take it. */
  isDao?: boolean;
  /** Its size. */
  className: string;
}

/** A sign such as an emoji takes several characters. */
const LETTERS = new Intl.Segmenter("en", { granularity: "grapheme" });
const firstLetter = (name: string) =>
  LETTERS.segment(name).containing(0)?.segment.toUpperCase();

/** An app by its picture, or by its first letter while that isn't in, and when it never is. */
export function AppPicture({
  name,
  image,
  isDao = false,
  className,
}: AppPictureProps) {
  const src = ipfsToGatewayUrl(image);
  const [shown, setShown] = useState<string>();
  const isShown = !!src && shown === src;
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid shrink-0 place-items-center overflow-clip rounded-md border border-edge bg-secondary font-semibold text-muted",
        className,
      )}
    >
      {isShown ? null : isDao ? (
        <Logomark size={18} className="text-contrast" />
      ) : (
        firstLetter(name)
      )}
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          onLoad={() => setShown(src)}
          className={cn(
            "absolute inset-0 size-full object-cover",
            !isShown && "opacity-0",
          )}
        />
      )}
    </span>
  );
}
