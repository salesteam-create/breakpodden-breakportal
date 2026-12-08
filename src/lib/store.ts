// Prototype persistence: draws live in localStorage, the stream window is fed
// through BroadcastChannel (with a storage-event fallback).

import { useEffect, useState } from 'react';
import { reactToDraw } from './mood.ts';
import type { DrawInputs } from './fair.ts';
import { CHECKLISTS } from './data.ts';

export interface DrawRecord {
  id: string;
  title: string;
  createdAt: number;
  seed: string;
  commitment: string;
  inputs: DrawInputs;
  revealed: boolean;
  /** Wheel: number of spins made. */
  spins?: number;
  /** Published result, compared against the recomputation on the proof page. */
  result?: string[];
  /** Set when the host voids the draw; the record stays public with its reason. */
  voided?: { reason: string; at: number };
  /** ID of the voided draw this one replaces. */
  replaces?: string;
  /** Filler draw in "winners choose" mode: team picked by each winner, in winning order. */
  picks?: { entry: string; team: string }[];
  /** Break this draw belongs to, and which stage: the filler draw or the team draw. */
  breakId?: string;
  stage?: 'filler' | 'team';
  log: { at: number; text: string }[];
}

const DRAWS_KEY = 'bp-draws';
const STREAM_KEY = 'bp-stream';
const CHECKLISTS_KEY = 'bp-checklists';
const BREAKS_KEY = 'bp-breaks';

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the prototype keeps working in memory */
  }
};

let memoryDraws: DrawRecord[] = read(DRAWS_KEY, []);

export const listDraws = () => memoryDraws.slice().sort((a, b) => b.createdAt - a.createdAt);
export const getDraw = (id: string) => listDraws().find((d) => d.id === id) ?? null;

export function saveDraw(d: DrawRecord) {
  memoryDraws = [d, ...memoryDraws.filter((x) => x.id !== d.id)];
  write(DRAWS_KEY, memoryDraws);
  notify();
}

/** Re-renders a component whenever a draw or a break setting is saved. */
const notify = () => window.dispatchEvent(new Event('bp-change'));
export function useStoreVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const on = () => setV((n) => n + 1);
    window.addEventListener('bp-change', on);
    return () => window.removeEventListener('bp-change', on);
  }, []);
  return v;
}

export const newDrawId = () => `D-${Date.now().toString(36).toUpperCase().slice(-6)}`;

/** Latest revealed, non-voided draw for a break stage. */
export const stageDraw = (breakId: string, stage: 'filler' | 'team') =>
  listDraws().find((d) => d.breakId === breakId && d.stage === stage && d.revealed && !d.voided) ?? null;

export const breakDraws = (breakId: string) => listDraws().filter((d) => d.breakId === breakId);

// ---- Host settings per break ------------------------------------------------

export interface BreakSettings {
  /** Y: filler slots the unsold spots were split into, set by the host. */
  fillerSlots?: number;
  /** Host unlocked the draw before all filler slots sold. */
  override?: { at: number; reason: string };
}

export const getBreakSettings = (id: string): BreakSettings => read<Record<string, BreakSettings>>(BREAKS_KEY, {})[id] ?? {};
export function saveBreakSettings(id: string, s: BreakSettings) {
  const all = read<Record<string, BreakSettings>>(BREAKS_KEY, {});
  write(BREAKS_KEY, { ...all, [id]: s });
  notify();
}

// ---- Box checklist library ------------------------------------------------

export const getChecklists = (): Record<string, string[]> => read(CHECKLISTS_KEY, CHECKLISTS);
export const saveChecklists = (c: Record<string, string[]>) => write(CHECKLISTS_KEY, c);

// ---- Stream channel -------------------------------------------------------

export type StreamPayload =
  | {
      kind: 'shuffle';
      title: string;
      subtitle: string;
      leftLabel: string;
      rightLabel: string;
      left: string[];
      order: string[];
      phase: 'ready' | 'sealed' | 'rolling' | 'shuffling' | 'revealed';
      dice: [number, number] | null;
      round: number;
      totalRounds: number;
      commitment: string;
      highlightTop?: number;
    }
  | {
      kind: 'wheel';
      title: string;
      subtitle: string;
      entries: string[];
      rotation: number;
      spinning: boolean;
      winner: string | null;
      commitment: string;
    }
  | {
      kind: 'duck';
      title: string;
      subtitle: string;
      ducks: string[];
      order: string[];
      duration: number;
      startedAt: number | null;
      commitment: string;
    }
  | { kind: 'idle' };

let channel: BroadcastChannel | null = null;
try {
  channel = new BroadcastChannel('bp-stream');
} catch {
  channel = null;
}

export function publishStream(p: StreamPayload) {
  reactToDraw(p);
  write(STREAM_KEY, p);
  channel?.postMessage(p);
}

export function useStream(): StreamPayload {
  const [state, setState] = useState<StreamPayload>(() => read(STREAM_KEY, { kind: 'idle' }));
  useEffect(() => {
    const onMsg = (e: MessageEvent) => setState(e.data as StreamPayload);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STREAM_KEY && e.newValue) setState(JSON.parse(e.newValue));
    };
    channel?.addEventListener('message', onMsg);
    window.addEventListener('storage', onStorage);
    return () => {
      channel?.removeEventListener('message', onMsg);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return state;
}

export function openStreamWindow() {
  const url = `${location.href.split('#')[0]}#/stream`;
  window.open(url, 'bp-stream', 'width=1280,height=720');
}

/** Clears every draw and the stream state, then reloads on the dashboard. */
export function resetDemo() {
  try {
    localStorage.removeItem(DRAWS_KEY);
    localStorage.removeItem(STREAM_KEY);
    localStorage.removeItem(CHECKLISTS_KEY);
    localStorage.removeItem(BREAKS_KEY);
  } catch {
    /* storage unavailable: nothing persisted to clear */
  }
  memoryDraws = [];
  publishStream({ kind: 'idle' });
  location.hash = '#/';
  location.reload();
}
