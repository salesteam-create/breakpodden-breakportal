import { useMemo, useState } from 'react';
import { ALL_BREAKS, breakDate, type Break } from '../lib/data.ts';
import { listDraws, useStoreVersion, type DrawRecord } from '../lib/store.ts';
import { downloadCsv } from '../components/Panels.tsx';
import Hero from '../components/Hero.tsx';
import Icon from '../components/Icon.tsx';
import { MEDIA } from '../media.ts';

interface Row { b: Break; team: DrawRecord | null; filler: DrawRecord | null; voided: number }

const day = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const pairsOf = (r: DrawRecord) => r.inputs.left.map((l, i) => [l, r.result?.[i] ?? ''] as const);

/** Finished breaks by date, with results, proofs and an export. Searchable by break number or buyer. */
export default function HistoryPage() {
  useStoreVersion();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const draws = listDraws();

  const groups = useMemo(() => {
    const rows: Row[] = ALL_BREAKS.map((b) => {
      const mine = draws.filter((d) => d.breakId === b.id);
      return {
        b,
        team: mine.find((d) => d.stage === 'team' && d.revealed && !d.voided) ?? null,
        filler: mine.find((d) => d.stage === 'filler' && d.revealed && !d.voided) ?? null,
        voided: mine.filter((d) => d.voided).length,
      };
    }).filter((r) => r.team || (r.b.format === 'pyt' && r.filler));
    const s = q.trim().toLowerCase();
    const hit = (r: Row) =>
      !s ||
      `#${r.b.number} ${r.b.title}`.toLowerCase().includes(s) ||
      [r.team, r.filler].some((d) => d && [...d.inputs.left, ...d.inputs.right].some((x) => x.toLowerCase().includes(s)));
    const byDay = new Map<string, Row[]>();
    for (const r of rows.filter(hit).sort((a, b) => b.b.day - a.b.day || b.b.time.localeCompare(a.b.time))) {
      const k = day(breakDate(r.b));
      byDay.set(k, [...(byDay.get(k) ?? []), r]);
    }
    return [...byDay.entries()];
  }, [draws, q]);

  const exportRow = (r: Row) => {
    const final = r.team ?? r.filler!;
    const head = r.b.format === 'random' ? ['#', 'Buyer', 'Team'] : ['#', 'Team', 'Filler winner'];
    downloadCsv(`break-${r.b.number}-results.csv`, [head, ...pairsOf(final).map(([a, c], i) => [String(i + 1), a, c])]);
  };

  return (
    <>
      <Hero
        image={MEDIA.heroShield}
        compact
        badge={{ icon: 'history', label: 'History' }}
        title="Break history"
        lede="Every finished break with its buyers, teams and proofs. Search by break number or buyer name."
        stats={[
          { label: 'Days', value: groups.length },
          { label: 'Breaks', value: groups.reduce((a, [, r]) => a + r.length, 0) },
          { label: 'Draws', value: draws.filter((d) => d.breakId).length },
        ]}
      />
      <div className="card">
        <div className="card-head">
          <div className="search hist-search">
            <Icon name="search" size={17} />
            <input type="search" placeholder="Break number or buyer…" aria-label="Search history" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {groups.length === 0 && <p className="dim card-pad">{q ? `Nothing matches "${q}".` : 'No finished breaks yet.'}</p>}
        {groups.map(([label, rows]) => (
          <section key={label} className="hist-day">
            <h4 className="hist-date"><Icon name="calendar" size={15} /> {label}</h4>
            {rows.map((r) => {
              const final = r.team ?? r.filler!;
              const isOpen = open === r.b.id;
              return (
                <div key={r.b.id} className="hist-row">
                  <div className="hist-line">
                    <button className="hist-toggle" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.b.id)}>
                      <Icon name={isOpen ? 'caret' : 'chevron'} size={14} />
                      <b>Break #{r.b.number}</b>
                      <span className="muted">{r.b.title}</span>
                    </button>
                    <span className="hist-meta">
                      <span className="tag">{r.b.format === 'random' ? 'Random team' : 'Pick your team'} · {r.b.time}</span>
                      {r.filler && <a className="tag" href={`#/proof/${r.filler.id}`}><Icon name="seal" size={12} /> Filler proof</a>}
                      {r.team && <a className="tag" href={`#/proof/${r.team.id}`}><Icon name="seal" size={12} /> Team proof</a>}
                      {r.voided > 0 && <span className="chip chip-void">{r.voided} voided</span>}
                      <button className="btn btn-sm" onClick={() => exportRow(r)}><Icon name="download" size={14} /> CSV</button>
                    </span>
                  </div>
                  {isOpen && (
                    <table className="hist-table">
                      <thead><tr><th>#</th><th>{r.b.format === 'random' ? 'Buyer' : 'Team'}</th><th>{r.b.format === 'random' ? 'Team' : 'Filler winner'}</th></tr></thead>
                      <tbody>
                        {pairsOf(final).map(([a, c], i) => (
                          <tr key={i}><td className="mono dim">{i + 1}</td><td>{a}</td><td>{c}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </>
  );
}
