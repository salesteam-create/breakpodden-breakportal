// Fires the full-screen win celebration from anywhere in the app.

export interface Win {
  /** Small label above the name, e.g. "Wheel of fortune". */
  game: string;
  /** The winner (a buyer handle). */
  name: string;
  /** What they won or got, e.g. the prize or the team. */
  prize?: string;
  /** Extra line, e.g. "14 teams assigned". */
  note?: string;
  tier?: 'gold' | 'lime' | 'violet';
}

type Fn = (w: Win) => void;
const fns = new Set<Fn>();
export const onWin = (f: Fn) => { fns.add(f); return () => { fns.delete(f); }; };
export const celebrate = (w: Win) => fns.forEach((f) => f(w));
