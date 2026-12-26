export interface SideWordProps {
  side?: "for" | "against";
}

/** The word FOR or AGAINST, in its color. */
export function SideWord({ side }: SideWordProps) {
  return side === "against" ? (
    <span className="font-medium text-warning">AGAINST</span>
  ) : (
    <span className="font-medium text-success">FOR</span>
  );
}
