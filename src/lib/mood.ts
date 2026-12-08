import { play } from './sfx.ts';
import { celebrate } from './win.ts';

// The host's mood, shared across the app. Draw screens publish what is
// happening (rolling, spinning, revealed) and every host on screen reacts.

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
  left?: string[];
  title?: string;
  subtitle?: string;
  round?: number;
}

let lastKey = '';
let lastRound = 0;
let raceTimer = 0;
let countTimers: number[] = [];

/** Maps what the draw is doing to a host reaction. Repeats of the same state are ignored. */
export function reactToDraw(p: DrawState) {
  let key = p.kind;
  if (p.kind === 'shuffle') key += p.phase;
  if (p.kind === 'wheel') key += `${p.spinning}${p.winner ?? ''}`;
  if (p.kind === 'duck') key += String(p.startedAt);
  // Each shuffle round gets its own riffle, even though the phase stays the same.
  if (p.kind === 'shuffle' && p.phase === 'shuffling' && p.round && p.round !== lastRound) play('shuffle', { rate: 0.92 + (p.round % 4) * 0.04 });
  if (p.kind === 'shuffle') lastRound = p.round ?? 0;
  if (key === lastKey) return;
  lastKey = key;
  if (p.kind === 'shuffle') {
    if (p.phase === 'sealed') { setMood('wave', 1600, 'Sealed. Nobody can change it now.'); play('seal'); }
    if (p.phase === 'rolling') { setMood('nervous', 0, 'Come on, big numbers…'); play('dice'); }
    if (p.phase === 'shuffling') setMood('nervous', 0, 'Shuffling the checklist…');
    if (p.phase === 'revealed') {
      setMood('celebrate', 5000, 'Results locked. Good luck everyone!');
      play('win');
      const n = Math.min(p.left?.length ?? 0, p.order?.length ?? 0);
      if (n) celebrate({ game: p.title ?? 'Draw', name: p.left![0], prize: p.order![0], note: n > 1 ? `and ${n - 1} more matched` : undefined, tier: 'lime' });
    }
    if (p.phase === 'ready') setMood('idle');
  }
  if (p.kind === 'wheel') {
    if (p.spinning) setMood('nervous', 0, 'Round and round it goes…');
    else if (p.winner) {
      setMood('celebrate', 5000, `${p.winner} wins!`);
      play('win');
      play('cheer', { volume: 0.7 });
      celebrate({ game: 'Wheel of fortune', name: p.winner, prize: p.subtitle?.split('prize: ')[1], tier: 'gold' });
    }
  }
  if (p.kind === 'duck') {
    window.clearTimeout(raceTimer);
    countTimers.forEach(clearTimeout);
    countTimers = [];
    if (p.startedAt) {
      const start = p.startedAt;
      const at = (ms: number, f: () => void) => { if (ms >= -50) countTimers.push(window.setTimeout(f, Math.max(0, ms))); };
      const until = start - Date.now();
      // Countdown beeps on each whole second before the start, then the horn and the splash.
      for (let k = Math.ceil(until / 1000); k >= 1; k--) at(until - k * 1000, () => play('beep'));
      at(until, () => { play('go'); play('splash', { volume: 0.8 }); setMood('nervous', 0, 'Paddle, little ducks!'); });
      const dur = (p.duration ?? 10) * 1000;
      for (let q = 1; q <= 4; q++) at(until + (dur * q) / 5, () => play('quack', { rate: 0.85 + Math.random() * 0.4 }));
      // The winner crosses at 78% of the race time (see DuckRace).
      at(until + dur * 0.78, () => { play('win'); play('cheer', { volume: 0.7 }); });
      raceTimer = window.setTimeout(() => {
        setMood('celebrate', 5000, p.order?.[0] ? `${p.order[0]} wins the race!` : undefined);
        if (p.order?.[0]) celebrate({ game: 'Duck race', name: p.order[0], prize: 'First across the line', note: p.order[1] ? `${p.order[1]} came second` : undefined, tier: 'gold' });
      }, Math.max(0, until + dur * 0.78 + 3200)); // after the camera's victory orbit around the winning duck
    }
  }
  if (p.kind === 'idle') setMood('idle');
}
