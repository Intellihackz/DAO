import type { Stage } from "@intuition-box/core/dao/stage";
import {
  Circle,
  CircleCheck,
  CircleDashed,
  CircleDot,
  type LucideIcon,
} from "lucide-react";

const ICON: Record<Stage, LucideIcon> = {
  proposed: CircleDashed,
  upcoming: Circle,
  live: CircleDot,
  ended: CircleCheck,
};

export interface StageIconProps {
  stage: Stage;
}

/** A stage as a circle that fills up along the way. Decorative: the stage's name stands beside it or above. */
export function StageIcon({ stage }: StageIconProps) {
  const Icon = ICON[stage];
  return (
    <Icon
      aria-hidden
      className={`size-4 shrink-0 ${stage === "live" ? "text-primary" : "text-muted"}`}
    />
  );
}
