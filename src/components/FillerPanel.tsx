import { useState } from 'react';
import { kr, type Break } from '../lib/data.ts';
import { fillerPrice, fillersSold, minFillerSlots, unsoldCount, unsoldValue } from '../lib/breaks.ts';
import type { useBreak } from '../lib/useBreak.ts';
import Icon from './Icon.tsx';

type Info = ReturnType<typeof useBreak>;

/** Filler maths for one break: X unsold, Y slots set by the host, price per slot, sales so far. */
export function FillerPanel({ brk, info, editable }: { brk: Break; info: Info; editable: boolean }) {
  const x = unsoldCount(brk);
  const value = unsoldValue(brk);
  const sold = fillersSold(brk);
  const [draft, setDraft] = useState(String(info.y));
  if (x === 0) return null;
  const min = minFillerSlots(brk);
  const n = Number(draft);
  const valid = Number.isInteger(n) && n >= min && n <= 500;
  const unit = brk.format === 'random' ? 'spots' : 'teams';
  return (
    <div className="card card-pad stack">
      <div className="spread">
        <h3>Fillers</h3>
        <span className={`chip ${sold >= info.y ? 'chip-good' : 'chip-gold'}`}>{sold}/{info.y} sold</span>
      </div>
      <div className="progress"><span style={{ width: `${Math.min(100, (sold / info.y) * 100)}%` }} /></div>
      <div className="spread muted" style={{ fontSize: 13.5 }}><span>Unsold {unit} (X)</span><b className="strong">{x} · {kr(value)}</b></div>
      <div className="spread muted" style={{ fontSize: 13.5 }}><span>Filler slots (Y)</span><b className="strong">{info.y}</b></div>
      <div className="spread muted" style={{ fontSize: 13.5 }}><span>Price per filler</span><b className="strong">{kr(fillerPrice(value, info.y))}</b></div>
      {editable ? (
        <form
          className="row"
          style={{ alignItems: 'flex-end' }}
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) info.setY(n);
          }}
        >
          <div className="field" style={{ flex: 1 }}>
            <label htmlFor={`y-${brk.id}`}>Split the unsold {unit} into</label>
            <input id={`y-${brk.id}`} type="number" min={min} max={500} value={draft} onChange={(e) => setDraft(e.target.value)} />
          </div>
          <button className="btn btn-sm" type="submit" disabled={!valid || n === info.y}>Set Y</button>
        </form>
      ) : (
        <span className="hint">Y is locked once the filler draw is sealed.</span>
      )}
      {editable && !valid && <span className="hint" role="alert">Y must be at least {min}: one slot per unsold {unit.slice(0, -1)} and every filler already sold.</span>}
      <span className="hint">The top {x} of the shuffled filler list win the unsold {unit}. Changing Y updates the Shopify filler product (simulated).</span>
      {info.override && (
        <div className="warn-box">
          <Icon name="unlock" size={15} /> Unlocked by host before the fillers sold out: "{info.settings.override!.reason}"
          {editable && <button className="btn btn-sm" style={{ marginLeft: 'auto' }} onClick={info.relock}>Lock again</button>}
        </div>
      )}
    </div>
  );
}

/** Shown in place of the seal button while filler slots are still for sale. */
export function FillerLock({ brk, info, onUnlock }: { brk: Break; info: Info; onUnlock: (reason: string) => void }) {
  const left = info.y - fillersSold(brk);
  return (
    <>
      <div className="warn-box" role="status">
        <Icon name="lock" size={16} /> {fillersSold(brk)} of {info.y} filler slots sold. The draw unlocks when the last {left} sell.
      </div>
      <button
        className="btn btn-outline"
        onClick={() => {
          const reason = prompt('Why run the draw before all filler slots are sold? This is shown on the proof log.', 'Host decision: run with the fillers sold so far');
          if (reason && reason.trim()) onUnlock(reason.trim());
        }}
      >
        <Icon name="unlock" size={16} /> Override and unlock
      </button>
    </>
  );
}
