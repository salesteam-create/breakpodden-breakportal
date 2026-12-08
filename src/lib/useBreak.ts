import type { Break } from './data.ts';
import { breakState, fillersSold, minFillerSlots } from './breaks.ts';
import { getBreakSettings, saveBreakSettings, stageDraw, useStoreVersion } from './store.ts';

/** Status, host settings and finished draws of one break, kept current as draws are saved. */
export function useBreak(b: Break) {
  useStoreVersion();
  return breakInfo(b);
}

export function breakInfo(b: Break) {
  const settings = getBreakSettings(b.id);
  const y = Math.max(settings.fillerSlots ?? b.fillerSlots, minFillerSlots(b));
  const fillerRecord = stageDraw(b.id, 'filler');
  const teamRecord = stageDraw(b.id, 'team');
  const override = !!settings.override;
  const state = breakState(b, { y, override, fillerDone: !!fillerRecord, teamDone: !!teamRecord });
  return {
    settings,
    y,
    override,
    fillerRecord,
    teamRecord,
    state,
    fillersOpen: y - fillersSold(b),
    setY: (n: number) => saveBreakSettings(b.id, { ...settings, fillerSlots: Math.max(n, minFillerSlots(b)) }),
    unlock: (reason: string) => saveBreakSettings(b.id, { ...settings, override: { at: Date.now(), reason } }),
    relock: () => saveBreakSettings(b.id, { ...settings, override: undefined }),
  };
}
