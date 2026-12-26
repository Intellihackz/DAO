import { STAGE_LABEL, type Stage } from "@intuition-box/core/dao/stage";
import { Badge, type BadgeProps } from "@waveso/ui/badge";

const VARIANT: Record<Stage, BadgeProps["variant"]> = {
  proposed: "outline",
  upcoming: "outline",
  live: "default",
  ended: "secondary",
};

export interface StageBadgeProps {
  stage: Stage;
  /** The name its content type gives the stage, when it has its own. */
  label?: string;
}

/** The stage of an item on its own page, with a dot that beats while it is live. */
export function StageBadge({
  stage,
  label = STAGE_LABEL[stage],
}: StageBadgeProps) {
  return (
    <Badge variant={VARIANT[stage]}>
      {stage === "live" && (
        <span className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" />
      )}
      {label}
    </Badge>
  );
}
