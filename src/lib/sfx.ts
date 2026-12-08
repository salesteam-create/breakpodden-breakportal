// Game sounds (generated with Higgsfield). Web Audio, decoded on first use,
// unlocked by the first click. A mute switch in the top bar is remembered.

import { useEffect, useState } from 'react';
import beep from '../assets/sfx/beep.mp3';
import cheer from '../assets/sfx/cheer.mp3';
import coin from '../assets/sfx/coin.mp3';
import dice from '../assets/sfx/dice.mp3';
import flip from '../assets/sfx/flip.mp3';
import go from '../assets/sfx/go.mp3';
import quack from '../assets/sfx/quack.mp3';
import seal from '../assets/sfx/seal.mp3';
import shuffle from '../assets/sfx/shuffle.mp3';
import splash from '../assets/sfx/splash.mp3';
import tap from '../assets/sfx/tap.mp3';
import tick from '../assets/sfx/tick.mp3';
import win from '../assets/sfx/win.mp3';

const SRC = { beep, cheer, coin, dice, flip, go, quack, seal, shuffle, splash, tap, tick, win };
export type Sfx = keyof typeof SRC;
const VOL: Partial<Record<Sfx, number>> = { tick: 0.35, tap: 0.35, quack: 0.5, shuffle: 0.6, flip: 0.55, beep: 0.6 };
const KEY = 'bp-sound';

let ctx: AudioContext | null = null;
const buffers = new Map<Sfx, Promise<AudioBuffer | null>>();
let muted = (() => { try { return localStorage.getItem(KEY) === 'off'; } catch { return false; } })();
const listeners = new Set<(m: boolean) => void>();
// The pop-out stream window stays silent, so a host with both open hears each sound once.
const silent = () => typeof location !== 'undefined' && location.hash.startsWith('#/stream');

function audio() {
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return null; }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function load(name: Sfx) {
  let p = buffers.get(name);
  if (!p) {
    const ac = audio();
    p = ac
      ? fetch(SRC[name]).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).catch(() => null)
      : Promise.resolve(null);
    buffers.set(name, p);
  }
  return p;
}

/** Plays a sound. `rate` shifts pitch slightly so repeats feel alive. */
export function play(name: Sfx, opts: { volume?: number; rate?: number } = {}) {
  if (muted || silent() || typeof window === 'undefined') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches && name === 'tick') return;
  const ac = audio();
  if (!ac) return;
  void load(name).then((buf) => {
    if (!buf || muted) return;
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts.rate ?? 1;
    const g = ac.createGain();
    g.gain.value = (opts.volume ?? 1) * (VOL[name] ?? 0.8);
    src.connect(g).connect(ac.destination);
    src.start();
  });
}

export function setMuted(m: boolean) {
  muted = m;
  try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* per visit */ }
  listeners.forEach((f) => f(m));
  if (!m) play('coin');
}

export function useMuted() {
  const [m, setM] = useState(muted);
  useEffect(() => { listeners.add(setM); return () => { listeners.delete(setM); }; }, []);
  return m;
}

/** Unlocks audio on the first gesture and gives every chunky button a soft tap. */
export function installSfx() {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    audio();
    (['tick', 'tap', 'dice', 'shuffle', 'flip', 'win'] as Sfx[]).forEach(load);
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest('.btn, .pd-game, .pd-pick button, .seg button, .pick-tile');
    if (el && !(el as HTMLButtonElement).disabled) play('tap', { rate: 0.95 + Math.random() * 0.1 });
  }, true);
}
