/** Where something stands in the sky, in percents of its square from the top left. */
export interface Spot {
  x: number;
  y: number;
}

export type Ring = 1 | 2;

/** The middle, where whoever the sky is about stands. */
export const MIDDLE: Spot = { x: 50, y: 50 };

/** How far each ring is from the middle, in percents of the square. */
export const RADIUS: Record<Ring, number> = { 1: 22, 2: 41 };

const TURN = 2 * Math.PI;

/**
 * Everything around its ring, evenly, in the order given, clockwise from the
 * top. The outer ring starts half a step later, so that names don't stand in
 * line with the ones inside.
 */
export function spotsOf(
  bodies: readonly { id: string; ring: Ring }[],
): Map<string, Spot> {
  const spots = new Map<string, Spot>();
  for (const ring of [1, 2] as const) {
    const around = bodies.filter((body) => body.ring === ring);
    around.forEach(({ id }, i) => {
      const angle =
        ((i + (ring === 2 ? 0.5 : 0)) / around.length) * TURN - TURN / 4;
      spots.set(id, {
        x: 50 + RADIUS[ring] * Math.cos(angle),
        y: 50 + RADIUS[ring] * Math.sin(angle),
      });
    });
  }
  return spots;
}

/** A number from 0 to 1 that is always the same for an address. */
const chanceOf = (address: string, from: number) =>
  parseInt(address.slice(from, from + 6), 16) / 0xffffff;

/**
 * Where an account's star is: its own place, always the same, clear of the
 * middle. It is told by the end of the address, since the indexer gives the
 * first ones by address when there are many, and they start alike.
 */
export function starOf(address: string): Spot {
  const angle = chanceOf(address, 36) * TURN;
  // spread by area, or the stars would gather near the middle
  const far = 11 + 38 * Math.sqrt(chanceOf(address, 30));
  return { x: 50 + far * Math.cos(angle), y: 50 + far * Math.sin(angle) };
}
