/**
 * Where something members decide stands (glossary, Stage). Every content type
 * goes through the same stages, in this order: put forward, decided and to
 * come, running, done.
 */
export const STAGES = ["proposed", "upcoming", "live", "ended"] as const;

export type Stage = (typeof STAGES)[number];

/** The word the app shows for each stage. */
export const STAGE_LABEL: Record<Stage, string> = {
  proposed: "Proposed",
  upcoming: "Upcoming",
  live: "Live",
  ended: "Ended",
};
