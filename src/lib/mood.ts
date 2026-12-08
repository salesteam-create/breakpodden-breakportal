// The puffin's mood, shared across the app. Draw screens publish what is
// happening (rolling, spinning, revealed) and every puffin on screen reacts.

export type Mood = 'idle' | 'wave' | 'hop' | 'nervous' | 'celebrate';
export interface MoodEvent { mood: Mood; hold: number; line?: string }

const EVENT = 'bp-mood';
let current: MoodEvent = { mood: 'idle', hold: 0 };

/** Sets the mood for `hold` ms (0 keeps it until the next change), with an optional speech line. */
export function setMood(mood: Mood, hold = 0, line?: string) {
  current = { mood, hold, line };
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<MoodEvent>(EVENT, { detail: current }));
}

export function currentMood() {
  return current;
}

export function onMood(fn: (e: MoodEvent) => void) {
  const h = (e: Event) => fn((e as CustomEvent<MoodEvent>).detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
}

// ---- Reactions to the draw -------------------------------------------------

interface DrawState {
  kind: string;
  phase?: string;
  spinning?: boolean;
  winner?: string | null;
  startedAt?: number | null;
  duration?: number;
  order?: string[];
}

let lastKey = '';
let raceTimer = 0;

/** Maps what the draw is doing to a puffin reaction. Repeats of the same state are ignored. */
export function reactToDraw(p: DrawState) {
  let key = p.kind;
  if (p.kind === 'shuffle') key += p.phase;
  if (p.kind === 'wheel') key += `${p.spinning}${p.winner ?? ''}`;
  if (p.kind === 'duck') key += String(p.startedAt);
  if (key === lastKey) return;
  lastKey = key;
  if (p.kind === 'shuffle') {
    if (p.phase === 'sealed') setMood('wave', 1600, 'Sealed. Nobody can change it now.');
    if (p.phase === 'rolling') setMood('nervous', 0, 'Come on, big numbers…');
    if (p.phase === 'shuffling') setMood('nervous', 0, 'Shuffling the checklist…');
    if (p.phase === 'revealed') setMood('celebrate', 5000, 'Results locked. Good luck everyone!');
    if (p.phase === 'ready') setMood('idle');
  }
  if (p.kind === 'wheel') {
    if (p.spinning) setMood('nervous', 0, 'Round and round it goes…');
    else if (p.winner) setMood('celebrate', 5000, `${p.winner} wins!`);
  }
  if (p.kind === 'duck') {
    window.clearTimeout(raceTimer);
    if (p.startedAt) {
      setMood('nervous', 0, 'Paddle, little ducks!');
      const end = p.startedAt + (p.duration ?? 10) * 1000 - Date.now();
      raceTimer = window.setTimeout(() => setMood('celebrate', 5000, p.order?.[0] ? `${p.order[0]} wins the race!` : undefined), Math.max(0, end));
    }
  }
  if (p.kind === 'idle') setMood('idle');
}
