// Sample past breaks. Their draws are made with the real engine from fixed seeds,
// so the proof page verifies them like any other draw.

import { ALL_BREAKS, CHECKLISTS, breakDate, entriesFrom, entryBuyer, spotRows, type Break } from './data.ts';
import { commitmentFor, runShuffleDraw, type DrawInputs } from './fair.ts';
import { sha256Hex } from './sha256.ts';
import { getDraw, saveDraw, type DrawRecord } from './store.ts';
import { unsoldCount } from './breaks.ts';

function record(b: Break, stage: 'filler' | 'team', inputs: DrawInputs, minute: number): DrawRecord {
  const seed = sha256Hex(`breakportal-sample-${b.id}-${stage}`);
  const outcome = runShuffleDraw(seed, inputs);
  const [h, m] = b.time.split(':').map(Number);
  const at = breakDate(b);
  at.setHours(h, m + minute);
  const t = at.getTime();
  return {
    id: `D-S${b.id}${stage === 'filler' ? 'F' : 'T'}`,
    title: `Break #${b.number} · ${stage === 'filler' ? 'Filler draw' : b.title}`,
    createdAt: t,
    seed,
    commitment: commitmentFor(seed, inputs),
    inputs,
    revealed: true,
    result: outcome.rounds.at(-1),
    breakId: b.id,
    stage,
    log: [
      { at: t, text: 'Draw sealed. Commitment published' },
      { at: t + 30_000, text: `Dice rolled ${outcome.dice?.[0]} + ${outcome.dice?.[1]} = ${outcome.rounds.length} shuffles` },
      { at: t + 60_000, text: 'Results locked. Seed revealed for verification' },
    ],
  };
}

/** Adds the sample history once per device (and again after a demo reset). */
export function seedHistory() {
  for (const b of ALL_BREAKS.filter((x) => x.day < 0 && x.format === 'random')) {
    if (getDraw(`D-S${b.id}T`)) continue;
    const buyers = spotRows(b).map((r) => r.buyer);
    const x = unsoldCount(b);
    if (x > 0) {
      const filler = record(b, 'filler', { kind: 'filler', left: Array.from({ length: x }, (_, i) => `Open spot ${i + 1}`), right: entriesFrom(b.fillers) }, 0);
      saveDraw(filler);
      buyers.push(...filler.result!.slice(0, x).map(entryBuyer));
    }
    saveDraw(record(b, 'team', { kind: 'team', left: buyers, right: CHECKLISTS[b.box] }, 5));
  }
}
