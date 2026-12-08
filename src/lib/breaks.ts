// Break status and filler maths. Pure functions: no storage, no images, so they run in node tests.

import type { Break } from './data.ts';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Spots (random team) or teams (pick your team) sold through the normal listing. */
export const spotsSold = (b: Break) =>
  b.format === 'random' ? sum((b.orders ?? []).map((o) => o.qty)) : (b.teams ?? []).filter(([, , o]) => o).length;

export const spotsTotal = (b: Break) => (b.format === 'random' ? b.spots : (b.teams ?? []).length);

/** X: spots or teams left unsold when sales close. */
export const unsoldCount = (b: Break) => Math.max(0, spotsTotal(b) - spotsSold(b));

/** Value of the unsold spots or teams, the amount the fillers have to cover. */
export const unsoldValue = (b: Break) =>
  b.format === 'random'
    ? unsoldCount(b) * (b.slotPrice ?? 0)
    : sum((b.teams ?? []).filter(([, , o]) => !o).map(([, p]) => p));

export const fillersSold = (b: Break) => sum(b.fillers.map(([, q]) => q));

/** Price of one filler slot when the unsold value is split into y slots. */
export const fillerPrice = (value: number, y: number) => (y > 0 ? Math.ceil(value / y) : 0);

/** Y can never go below the unsold count (each winner needs one spot) or below the fillers already sold. */
export const minFillerSlots = (b: Break) => Math.max(unsoldCount(b), fillersSold(b), 1);

export type BreakStatus = 'fillers' | 'ready' | 'filler-done' | 'done';

export interface BreakState {
  status: BreakStatus;
  label: string;
  /** True when the draw is held back because filler slots are still unsold. */
  locked: boolean;
}

/**
 * Where a break stands. y = filler slots set by the host, override = host unlocked
 * the draw before the fillers sold out, fillerDone / teamDone = a revealed, non-voided draw exists.
 */
export function breakState(
  b: Break,
  o: { y: number; override: boolean; fillerDone: boolean; teamDone: boolean },
): BreakState {
  const x = unsoldCount(b);
  const sold = fillersSold(b);
  const needsTeamDraw = b.format === 'random';
  if (needsTeamDraw ? o.teamDone : x === 0 || o.fillerDone) return { status: 'done', label: 'Done', locked: false };
  if (x > 0 && !o.fillerDone && sold < o.y && !o.override)
    return { status: 'fillers', label: `Fillers ${sold}/${o.y} sold`, locked: true };
  if (x > 0 && o.fillerDone) return { status: 'filler-done', label: 'Fillers drawn · team draw next', locked: false };
  if (x > 0) return { status: 'ready', label: o.override && sold < o.y ? 'Unlocked by host' : 'Ready · filler draw first', locked: false };
  return { status: 'ready', label: 'Ready to draw', locked: false };
}
