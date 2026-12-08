import { useState } from 'react';
import { ALL_BREAKS, breakBuyers, entryBuyer, type Break } from '../lib/data.ts';
import { stageDraw } from '../lib/store.ts';
import Icon from './Icon.tsx';

/** Everyone who holds a spot or team in a break, filler winners included once the draws are done. */
function holders(b: Break): string[] {
  const team = stageDraw(b.id, 'team');
  if (b.format === 'random' && team) return team.inputs.left;
  const filler = stageDraw(b.id, 'filler');
  const winners = filler ? (filler.picks?.map((p) => p.entry) ?? filler.result!.slice(0, filler.inputs.left.length)).map(entryBuyer) : [];
  return [...breakBuyers(b), ...winners];
}

const when = (b: Break) => (b.day === 0 ? `today ${b.time}` : b.day === -1 ? `yesterday ${b.time}` : `${-b.day} days ago`);

/** Giveaway entrants: typed or pasted names, plus buyers pulled from any break. */
export default function EntryEditor({ entries, onChange, disabled, max }: { entries: string[]; onChange: (e: string[]) => void; disabled?: boolean; max?: number }) {
  const [text, setText] = useState('');
  const [from, setFrom] = useState(ALL_BREAKS[0].id);
  const [per, setPer] = useState<'buyer' | 'spot'>('spot');

  const addTyped = () => {
    const names = text.split(/[\n,;]/).map((s) => s.trim()).filter(Boolean);
    if (!names.length) return;
    onChange([...entries, ...names]);
    setText('');
  };
  const addBreak = () => {
    const b = ALL_BREAKS.find((x) => x.id === from)!;
    const list = holders(b);
    onChange([...entries, ...(per === 'buyer' ? [...new Set(list)] : list)]);
  };
  const removeAt = (i: number) => onChange(entries.filter((_, j) => j !== i));
  const over = max !== undefined && entries.length > max;

  return (
    <div className="card card-pad stack">
      <div className="spread">
        <h3>Entries</h3>
        <span className="dim mono">{entries.length}{max ? `/${max}` : ''}</span>
      </div>
      {disabled ? (
        <span className="hint">Entries are locked in the sealed draw.</span>
      ) : (
        <>
          <div className="field">
            <label htmlFor="entry-names">Add names</label>
            <textarea
              id="entry-names"
              rows={3}
              placeholder="Type or paste names, one per line or separated by commas"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) addTyped(); }}
            />
          </div>
          <button className="btn btn-sm" onClick={addTyped} disabled={!text.trim()}><Icon name="plus" size={14} /> Add names</button>
          <div className="field">
            <label htmlFor="entry-break">Add buyers from a break</label>
            <select id="entry-break" value={from} onChange={(e) => setFrom(e.target.value)}>
              {ALL_BREAKS.map((b) => (
                <option key={b.id} value={b.id}>Break #{b.number} · {when(b)}</option>
              ))}
            </select>
          </div>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <div className="seg" role="group" aria-label="Entries per buyer">
              <button className={per === 'spot' ? 'on' : ''} aria-pressed={per === 'spot'} onClick={() => setPer('spot')}>One per spot</button>
              <button className={per === 'buyer' ? 'on' : ''} aria-pressed={per === 'buyer'} onClick={() => setPer('buyer')}>One per buyer</button>
            </div>
            <button className="btn btn-sm" onClick={addBreak}><Icon name="users" size={14} /> Add buyers</button>
          </div>
        </>
      )}
      {over && <span className="hint" role="alert">Only the first {max} entries take part.</span>}
      {entries.length > 0 ? (
        <div className="entry-chips" aria-label="Current entries">
          {entries.map((e, i) => (
            <span key={`${e}-${i}`} className="entry-chip">
              {e}
              {!disabled && <button aria-label={`Remove ${e}`} onClick={() => removeAt(i)}><Icon name="x" size={12} /></button>}
            </span>
          ))}
        </div>
      ) : (
        <span className="dim">No entries yet.</span>
      )}
      {!disabled && entries.length > 0 && (
        <button className="btn btn-sm" onClick={() => onChange([])}><Icon name="trash" size={14} /> Clear all</button>
      )}
    </div>
  );
}
