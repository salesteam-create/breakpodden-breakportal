import type { CSSProperties } from 'react';
import { PROPS } from '../art.ts';
import { play } from '../lib/sfx.ts';
import { useEffect, useState } from 'react';
import { inputsHash } from '../lib/fair.ts';
import type { DrawRecord } from '../lib/store.ts';
import Icon from './Icon.tsx';

export function Steps({ labels, current }: { labels: string[]; current: number }) {
  return (
    <div className="steps">
      {labels.map((l, i) => (
        <div key={l} className={`step${i < current ? ' done' : i === current ? ' now' : ''}`}>
          <i>{i < current ? <Icon name="check" size={13} weight="bold" /> : i + 1}</i>
          {l}
        </div>
      ))}
    </div>
  );
}

export function FairnessPanel({ record, revealed }: { record: DrawRecord | null; revealed: boolean }) {
  return (
    <div className="card">
      <div className="card-head">
        <h3 className="row"><Icon name="shield" size={17} className="gold" /> Fairness</h3>
        {record ? (
          revealed ? <span className="chip chip-good">Verifiable</span> : <span className="chip chip-gold">Sealed</span>
        ) : (
          <span className="chip">Not sealed</span>
        )}
      </div>
      <div className="card-pad" style={{ paddingTop: 6, paddingBottom: 6 }}>
        {!record && (
          <p className="muted" style={{ fontSize: 13.5, margin: '10px 0' }}>
            Sealing locks the buyer list, the team list and a secret random seed before anyone rolls. The fingerprint is shown on stream so nothing can be changed afterwards.
          </p>
        )}
        {record && (
          <>
            <div className="kv">
              <label>Draw ID</label>
              <div className="val">
                {record.id}
                {record.replaces && <span className="dim"> · replaces voided {record.replaces}</span>}
              </div>
            </div>
            {record.inputs.shuffles && (
              <div className="kv">
                <label>Shuffle count</label>
                <div className="val">{record.inputs.shuffles}, set by host and locked at seal</div>
              </div>
            )}
            <div className="kv">
              <label>Commitment (shown before roll)</label>
              <div className="val gold">{record.commitment}</div>
            </div>
            <div className="kv">
              <label>Inputs fingerprint</label>
              <div className="val">{inputsHash(record.inputs)}</div>
            </div>
            <div className="kv">
              <label>Secret seed</label>
              <div className="val">
                {revealed ? record.seed : <span className="lock"><Icon name="lock" size={14} /> Revealed after the results are locked</span>}
              </div>
            </div>
            {revealed && (
              <div style={{ padding: '12px 0' }}>
                <a className="btn btn-sm btn-outline btn-block" href={`#/proof/${record.id}`}>
                  Open public proof page <Icon name="arrow" size={14} />
                </a>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function VoidedPanel({ voided }: { voided: DrawRecord[] }) {
  if (voided.length === 0) return null;
  return (
    <div className="card">
      <div className="card-head">
        <h3>Voided draws</h3>
        <span className="chip chip-void">{voided.length}</span>
      </div>
      <div className="card-pad" style={{ paddingTop: 6, paddingBottom: 6 }}>
        {voided.map((d) => (
          <div key={d.id} className="kv">
            <label>{d.id} · {new Date(d.voided!.at).toLocaleTimeString('nb-NO')}</label>
            <div style={{ fontSize: 13.5 }}>"{d.voided!.reason}"</div>
            <a className="link sm" href={`#/proof/${d.id}`}>Public record <Icon name="arrow" size={13} /></a>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LogPanel({ log }: { log: { at: number; text: string }[] }) {
  return (
    <div className="card">
      <div className="card-head">
        <h3>Audit log</h3>
        <span className="dim mono">{log.length} events</span>
      </div>
      <div className="card-pad log" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {log.length === 0 && <p className="dim" style={{ margin: '10px 0' }}>Every step is time-stamped here.</p>}
        {log.map((l, i) => (
          <div key={log.length - i}>
            <time>{new Date(l.at).toLocaleTimeString('nb-NO')}</time>
            <span>{l.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Result cards that flip over one by one; every card shows a saved buyer and team pair. */
export function RevealGrid({ pairs }: { pairs: { who: string; what: string; n: number }[] }) {
  const [flipped, setFlipped] = useState(0);
  useEffect(() => {
    setFlipped(0);
    let f = 0;
    const t = window.setInterval(() => {
      if (f >= pairs.length) return;
      f += 1;
      play(f === pairs.length ? 'coin' : 'flip', { rate: 0.9 + (f % 5) * 0.05, volume: 0.7 });
      setFlipped(f);
    }, 180);
    return () => clearInterval(t);
  }, [pairs]);
  return (
    <div className="reveal" aria-live="polite">
      {pairs.map((p, i) => (
        <div key={i} className={`rcard${i < flipped ? ' flipped' : ''}`} style={{ '--i': i } as CSSProperties} aria-label={`#${p.n} ${p.what}: ${p.who}`}>
          <div className="rcard-inner">
            <div className="rcard-face rcard-back" aria-hidden="true"><img src={PROPS.cardback} alt="" /></div>
            <div className="rcard-face rcard-front">
              <span className="num">{String(p.n).padStart(2, '0')}<i>/{String(pairs.length).padStart(2, '0')}</i></span>
              <span className="what">{p.what}</span>
              <span className="who">{p.who}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
