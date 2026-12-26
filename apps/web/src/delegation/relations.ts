import type { Relation } from "@intuition-box/core/delegation/atlas-signals";

/** What people say of someone on Atlas, in the words of every screen, "Trusted by 37". */
export const RELATION_LABEL: Record<Relation, string> = {
  trust: "Trusted by",
  collaborates: "Collaborated with",
  follow: "Followed by",
  interacted: "Interacted with",
};

/** The order they come in, as the user set it (2026-12-08). */
export const RELATION_ORDER: readonly Relation[] = [
  "trust",
  "collaborates",
  "follow",
  "interacted",
];
