import { useMemo, useState } from 'react';
import { entriesFrom, entryBuyer, initialPytSlots, kr, type Break, type Slot } from '../lib/data.ts';
import { fillerPrice, unsoldValue } from '../lib/breaks.ts';
import { openStreamWindow, saveDraw, type DrawRecord } from '../lib/store.ts';
import { useBreak } from '../lib/useBreak.ts';
import { FillerLock, FillerPanel } from '../components/FillerPanel.tsx';
import { useShuffleDraw } from '../lib/useShuffleDraw.ts';
import ShuffleBoard from '../components/ShuffleBoard.tsx';
import { FairnessPanel, LogPanel, RevealGrid, Steps, VoidedPanel } from '../components/Panels.tsx';
import { RollProgress, ShuffleModeControl, VoidButton } from '../components/DrawControls.tsx';
import Icon from '../components/Icon.tsx';
import Hero from '../components/Hero.tsx';
import { AvatarStack } from '../components/Media.tsx';
import { MEDIA } from '../media.ts';

const STEPS = ['Open spots', 'Seal draw', 'Roll and shuffle', 'Reveal winners', 'Assign teams'];
type Assign = 'draw' | 'choose';
type Kind = 'sold' | 'open' | 'filler';
const slotKind = (s: Slot): Kind => (s.owner ? (s.viaFiller ? 'filler' : 'sold') : 'open');
const LEGEND: { kind: Kind; label: string }[] = [
  { kind: 'sold', label: 'Sold' },
  { kind: 'open', label: 'Open' },
  { kind: 'filler', label: 'Won via filler' },
];
/** Allow long split names ("Czechia/Slovakia/Serbia") to wrap after each slash. */
const breakable = (t: string) => t.replace(/\//g, '/\u200B');

/** Team-to-winner pairs of a finished filler draw. */
const savedPairs = (r: DrawRecord) =>
  r.picks ?? r.inputs.left.map((team, i) => ({ team, entry: r.result![i] }));

const applyPairs = (slots: Slot[], pairs: { entry: string; team: string }[]) => {
  const byTeam = new Map(pairs.map((p) => [p.team, p.entry]));
  return slots.map((x) => (byTeam.has(x.team) ? { ...x, owner: entryBuyer(byTeam.get(x.team)!), viaFiller: true } : x));
};

export default function PytBreak({ brk }: { brk: Break }) {
  const info = useBreak(brk);
  const saved = info.fillerRecord;
  const [slots, setSlots] = useState<Slot[]>(() => (saved ? applyPairs(initialPytSlots(brk), savedPairs(saved)) : initialPytSlots(brk)));
  const [mode, setMode] = useState<'board' | 'filler'>('board');
  const [assign, setAssign] = useState<Assign>('draw');
  const [fixed, setFixed] = useState<number | undefined>(undefined);
  const [filter, setFilter] = useState<Kind | null>(null);
  const [picks, setPicks] = useState<{ entry: string; team: string }[]>([]);
  const entries = useMemo(() => entriesFrom(brk.fillers), [brk]);
  const openTeams = useMemo(() => initialPytSlots(brk).filter((s) => !s.owner).map((s) => s.team), [brk]);

  const sold = slots.filter((s) => s.owner).length;
  const openValue = unsoldValue(brk);
  const price = fillerPrice(openValue, info.y);
  const soldValue = slots.filter((s) => s.owner && !s.viaFiller).reduce((a, s) => a + s.price, 0);
  const priceOf = (team: string) => slots.find((s) => s.team === team)?.price ?? 0;

  const draw = useShuffleDraw({
    kind: 'filler',
    title: `Break #${brk.number} · Filler draw`,
    subtitle: `${openTeams.length} open teams · ${entries.length} filler entries`,
    left: openTeams,
    right: entries,
    leftLabel: assign === 'choose' ? 'Pick order' : 'Open team',
    rightLabel: 'Filler entry',
    winTop: openTeams.length,
    shuffles: fixed,
    mode: assign === 'choose' ? 'choose' : undefined,
    breakId: brk.id,
    stage: 'filler',
  });
  const { phase, addLog } = draw;
  const winners = draw.order.slice(0, openTeams.length);

  const assignTeams = (pairs: { entry: string; team: string }[]) => setSlots((s) => applyPairs(s, pairs));

  const reveal = () => {
    draw.reveal();
    if (assign === 'draw') assignTeams(openTeams.map((team, i) => ({ team, entry: draw.order[i] })));
    else addLog(`Pick round open: ${winners.length} winners choose in winning order`);
  };

  const pick = (team: string) => {
    const entry = winners[picks.length];
    const next = [...picks, { entry, team }];
    setPicks(next);
    addLog(`Pick ${next.length}: ${entryBuyer(entry)} chose ${team}`);
    if (next.length === winners.length) {
      draw.savePicks(next);
      assignTeams(next);
      addLog('All open teams assigned');
    }
  };

  const voidDraw = (reason: string) => {
    draw.voidDraw(reason);
    setPicks([]);
    setSlots(initialPytSlots(brk));
  };

  /** Voids a filler draw finished in an earlier visit; the open teams go back to open. */
  const voidSaved = (reason: string) => {
    if (!saved) return;
    saveDraw({ ...saved, voided: { reason, at: Date.now() } });
    setSlots(initialPytSlots(brk));
  };
  const savedDone = !!saved && phase === 'ready';

  const picking = phase === 'revealed' && assign === 'choose' && picks.length < winners.length;
  const done = savedDone || (phase === 'revealed' && (assign === 'draw' || picks.length === winners.length));
  const step = savedDone ? 5 : phase === 'ready' ? 1 : phase === 'shuffled' ? 3 : phase === 'revealed' ? (done ? 5 : 4) : 2;
  const takenTeams = new Set(picks.map((p) => p.team));

  const pct = Math.round((sold / slots.length) * 100);
  return (
    <>
      <Hero
        image={MEDIA.heroFutera}
        vivid
        product
        compact
        badge={{ icon: 'bolt', label: `Break #${brk.number}` }}
        chips={
          <>
            <span className="tag"><Icon name="ticket" size={13} /> Pick your team</span>
            <span className="tag"><Icon name="clock" size={13} /> {brk.startsAt}</span>
            <span className="tag">{pct}% sold</span>
            <span className={`chip ${info.state.status === 'done' ? 'chip-good' : info.state.locked ? 'chip-gold' : ''}`}>{info.state.label}</span>
          </>
        }
        title={brk.title}
        stats={[
          { label: 'Box', value: kr(brk.boxPrice) },
          { label: 'Teams and splits', value: slots.length },
          { label: 'Sold', value: `${sold}/${slots.length}` },
        ]}
        actions={<button className="btn btn-outline" onClick={openStreamWindow}><Icon name="popout" size={17} /> Pop out stream view</button>}
        aside={<AvatarStack names={slots.filter((s) => s.owner).map((s) => s.owner!)} label="team owners" />}
        tabs={
          <div className="tabs" role="tablist" aria-label="Break view">
            <button role="tab" aria-selected={mode === 'board'} className={mode === 'board' ? 'on' : ''} onClick={() => setMode('board')}>
              <Icon name="grid" size={16} /> Team board
            </button>
            <button role="tab" aria-selected={mode === 'filler'} className={mode === 'filler' ? 'on' : ''} onClick={() => setMode('filler')}>
              <Icon name="ticket" size={16} /> Filler draw {done && <Icon name="check" size={14} />}
            </button>
          </div>
        }
      />

      {mode === 'board' ? (
        <div className="workspace">
          <div className="card">
            <div className="card-head">
              <div>
                <h3>Team board</h3>
                <span className="muted sm">Prices and splits from breakpodden.com</span>
              </div>
              <div className="legend" role="group" aria-label="Filter teams">
                {LEGEND.map((l) => {
                  const n = slots.filter((s) => slotKind(s) === l.kind).length;
                  return (
                    <button
                      key={l.kind}
                      className={filter === l.kind ? 'on' : ''}
                      aria-pressed={filter === l.kind}
                      disabled={n === 0}
                      title={n === 0 ? `No teams ${l.label.toLowerCase()} yet` : `Show only ${l.label.toLowerCase()} teams`}
                      onClick={() => setFilter(filter === l.kind ? null : l.kind)}
                    >
                      <i className={`lg-${l.kind}`} /> {l.label} <em>{n}</em>
                    </button>
                  );
                })}
                {filter && <button className="lg-clear" onClick={() => setFilter(null)}>Show all</button>}
              </div>
            </div>
            <div className="team-grid">
              {slots.filter((s) => !filter || slotKind(s) === filter).map((s) => (
                <div key={s.team} className={`tile${s.owner ? (s.viaFiller ? ' filled' : '') : ' open'}`}>
                  <span className="t">{breakable(s.team)}</span>
                  <span className="o">
                    <span>{s.owner ? (s.viaFiller ? <><Icon name="trophy" size={12} /> {s.owner}</> : s.owner) : 'Open'}</span>
                    <span>{kr(s.price)}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="side">
            <div className="card card-pad stack">
              <div className="spread"><h3>Sales</h3><span className="chip chip-gold">{pct}% sold</span></div>
              <div className="progress"><span style={{ width: `${(sold / slots.length) * 100}%` }} /></div>
              <div className="spread muted" style={{ fontSize: 13.5 }}><span>Sold value</span><b className="strong">{kr(soldValue)}</b></div>
              <div className="spread muted" style={{ fontSize: 13.5 }}><span>Open teams</span><b className="strong">{slots.length - sold}</b></div>
              <div className="spread muted" style={{ fontSize: 13.5 }}><span>Value before fillers</span><b className="strong">{kr(openValue)} open</b></div>
            </div>
            <FillerPanel brk={brk} info={info} editable={phase === 'ready' && !saved} />
            {openTeams.length > 0 && (
              <div className="card card-pad stack">
                <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                  Fillers sell the {kr(openValue)} of open teams as {kr(price)} entries. A sealed draw decides which {openTeams.length} entries win them.
                </p>
                <button className="btn btn-primary btn-block" onClick={() => setMode('filler')} disabled={done}>
                  {done ? <><Icon name="check" size={16} /> Filler draw done</> : <>Start filler draw <Icon name="arrow" size={16} /></>}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="workspace">
          <div className="card stage">
            <Steps labels={STEPS} current={step} />
            <div className="action-bar" key={`${phase}-${picking}-${done}`} style={{ flexWrap: 'wrap' }}>
              {phase === 'ready' && !savedDone && info.state.locked && (
                <FillerLock brk={brk} info={info} onUnlock={(r) => { info.unlock(r); addLog(`Host unlocked the filler draw early: "${r}"`); }} />
              )}
              {phase === 'ready' && !savedDone && !info.state.locked && (
                <>
                  <div className="stack" style={{ gap: 8 }}>
                    <div className="seg" role="group" aria-label="How winners get teams">
                      <button className={assign === 'draw' ? 'on' : ''} aria-pressed={assign === 'draw'} onClick={() => setAssign('draw')}>Paired by draw</button>
                      <button className={assign === 'choose' ? 'on' : ''} aria-pressed={assign === 'choose'} onClick={() => setAssign('choose')}>Winners choose</button>
                    </div>
                    <ShuffleModeControl value={fixed} onChange={setFixed} />
                  </div>
                  <button className="btn btn-primary btn-lg" onClick={draw.seal}><Icon name="lock" size={18} /> Seal the filler draw</button>
                  <span className="hint" style={{ maxWidth: 320 }}>
                    {assign === 'draw'
                      ? `Top ${openTeams.length} entries are paired with the open teams in list order.`
                      : `Top ${openTeams.length} entries pick a team, #1 first. The pick order is locked in the proof.`}
                  </span>
                </>
              )}
              {(phase === 'sealed' || phase === 'rolling' || phase === 'shuffling') && (
                <>
                  <RollProgress phase={phase} dice={draw.dice} rollId={draw.rollId} round={draw.round} total={draw.totalRounds} fixed={fixed} />
                  {phase === 'sealed' && (
                    <>
                      <button className="btn btn-primary btn-lg" onClick={draw.roll}>{fixed ? <><Icon name="shuffle" size={18} /> Start shuffling</> : <><Icon name="dice" size={18} /> Roll the dice</>}</button>
                      <span style={{ marginLeft: 'auto' }}><VoidButton onVoid={voidDraw} /></span>
                    </>
                  )}
                </>
              )}
              {phase === 'shuffled' && (
                <>
                  <RollProgress phase={phase} dice={draw.dice} rollId={draw.rollId} round={draw.round} total={draw.totalRounds} fixed={fixed} />
                  <button className="btn btn-primary btn-lg" onClick={reveal}><Icon name="sparkle" size={18} /> Reveal winners</button>
                  <span style={{ marginLeft: 'auto' }}><VoidButton onVoid={voidDraw} /></span>
                </>
              )}
              {picking && (
                <>
                  <span className="chip chip-gold">Pick {picks.length + 1} of {winners.length}</span>
                  <span className="hint">
                    <b className="gold">{entryBuyer(winners[picks.length])}</b> ({winners[picks.length].split(' · ')[1]}) chooses a team
                  </span>
                </>
              )}
              {done && (
                <>
                  <span className="chip chip-good">{openTeams.length} filler winners assigned</span>
                  <span className="hint">All {slots.length} teams are owned. The break can start.</span>
                  <div className="row" style={{ marginLeft: 'auto' }}>
                    <VoidButton onVoid={savedDone ? voidSaved : voidDraw} />
                    <button className="btn btn-sm" onClick={() => setMode('board')}>View team board <Icon name="arrow" size={14} /></button>
                  </div>
                </>
              )}
            </div>

            {picking ? (
              <div className="pick-layout">
                <div className="pick-order">
                  <div className="board-label">Pick order</div>
                  {winners.map((w, i) => (
                    <div key={w} className={`pick-row${i === picks.length ? ' now' : i < picks.length ? ' done' : ''}`}>
                      <span className="mono dim">{i + 1}</span>
                      <span>{entryBuyer(w)}</span>
                      <span className="tag">{picks[i]?.team ?? ''}</span>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="board-label">Open teams</div>
                  <div className="pick-grid">
                    {openTeams.map((t) => (
                      <button key={t} className={`tile open pick-tile${takenTeams.has(t) ? ' taken' : ''}`} disabled={takenTeams.has(t)} onClick={() => pick(t)}>
                        <span className="t">{breakable(t)}</span>
                        <span className="o"><span>{takenTeams.has(t) ? entryBuyer(picks.find((p) => p.team === t)!.entry) : 'Pick'}</span><span>{kr(priceOf(t))}</span></span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : done ? (
              <RevealGrid
                pairs={(savedDone ? savedPairs(saved!) : assign === 'choose' ? picks : openTeams.map((team, i) => ({ team, entry: draw.order[i] }))).map((p, i) => ({
                  who: p.entry,
                  what: p.team,
                  n: i + 1,
                }))}
              />
            ) : (
              <div className="board-scroll">
                <ShuffleBoard
                  left={assign === 'choose' ? openTeams.map((_, i) => `Pick #${i + 1}`) : openTeams}
                  order={draw.order}
                  leftLabel={assign === 'choose' ? 'Pick order' : 'Open team'}
                  rightLabel="Filler entry"
                  shuffling={phase === 'shuffling'}
                  winTop={openTeams.length}
                  rowH={32}
                />
              </div>
            )}
          </div>
          <div className="side">
            <FillerPanel brk={brk} info={info} editable={phase === 'ready' && !saved} />
            <FairnessPanel record={savedDone ? saved : draw.record} revealed={savedDone || phase === 'revealed'} />
            <VoidedPanel voided={draw.voided} />
            <LogPanel log={draw.log} />
          </div>
        </div>
      )}
    </>
  );
}
