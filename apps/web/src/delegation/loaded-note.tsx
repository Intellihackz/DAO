import {
  LOADED_SHARE,
  memberShare,
  type VoicesCarried,
} from "@intuition-box/core/delegation/voices-carried";

export interface LoadedNoteProps {
  /** Undefined while it is read, or when it couldn't be. */
  carried?: VoicesCarried;
  memberCount: number;
  /** Where one chooses, it advises to choose others too (ADR 0086). */
  isChoosing: boolean;
}

/** Says that someone already carries more than a quarter of the members' voices. A note, never a block. */
export function LoadedNote({
  carried,
  memberCount,
  isChoosing,
}: LoadedNoteProps) {
  if (!carried || memberShare(carried, memberCount) <= LOADED_SHARE)
    return null;
  return (
    <p role="note" className="text-warning">
      Already carries the voices of {carried.members} of the {memberCount}{" "}
      members.
      {isChoosing && " Choosing someone else too keeps more people deciding."}
    </p>
  );
}
