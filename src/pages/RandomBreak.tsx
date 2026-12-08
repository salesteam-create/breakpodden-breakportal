import { useMemo, useState } from 'react';
import { entriesFrom, entryBuyer, kr, spotRows, type Break } from '../lib/data.ts';
import { fillersSold, spotsSold, unsoldCount } from '../lib/breaks.ts';
import { getChecklists, openStreamWindow, saveDraw, type DrawRecord } from '../lib/store.ts';
import { useBreak } from '../lib/useBreak.ts';
import { useShuffleDraw } from '../lib/useShuffleDraw.ts';
import ShuffleBoard from '../components/ShuffleBoard.tsx';
import { FairnessPanel, LogPanel, RevealGrid, Steps, VoidedPanel, downloadCsv } from '../components/Panels.tsx';
import { RollProgress, ShuffleModeControl, VoidButton } from '../components/DrawControls.tsx';
import Dice from '../components/Dice.tsx';
import { runShuffleDraw } from '../lib/fair.ts';
import { FillerLock, FillerPanel } from '../components/FillerPanel.tsx';
import Icon from '../components/Icon.tsx';
import Hero from '../components/Hero.tsx';
import { AvatarStack } from '../components/Media.tsx';

type Log = { at: number; text: string }[];
type Info = ReturnType<typeof useBreak>;
const fillerTag = (entry: string) => `Filler ${entry.split(' · ')[1] ?? ''}`.trim();

export default function RandomBreak({ brk }: { brk: Break }) {
  const info = useBreak(brk);
  const x = unsoldCount(brk);
  const rows = useMemo(() => spotRows(brk), [brk]);
  const steps = x > 0
    ? ['Import buyers', 'Filler draw', 'Load checklist', 'Seal draw', 'Roll and shuffle', 'Reveal']
    : ['Import buyers', 'Load checklist', 'Seal draw', 'Roll and shuffle', 'Reveal'];

  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(info.teamRecord || info.fillerRecord ? rows.length : 0);
  const [preLog, setPreLog] = useState<Log>([]);
  const [winners, setWinners] = useState<string[] | null>(info.fillerRecord ? info.fillerRecord.result!.slice(0, x) : null);
  // A break finished in an earlier visit opens on its saved results; one finished now stays on the live stage.
  const [doneOnOpen, setDoneOnOpen] = useState(!!info.teamRecord);
  // Demo replay: void the finished team draw (its proof stays, marked voided) and run the stage again.
  const [run, setRun] = useState(0);
  const playAgain = (rec: DrawRecord | null) => {
    if (rec) saveDraw({ ...rec, voided: { reason: 'Played again in the demo', at: Date.now() } });
    setDoneOnOpen(false);
    setRun((n) => n + 1);
  };
  const addPre = (text: string) => setPreLog((l) => [{ at: Date.now(), text }, ...l]);
  const allImported = imported === rows.length;

  const importOrders = () => {
    setImporting(true);
    addPre(`Fetching paid orders for Shopify product "Break #${brk.number}"`);
    let n = 0;
    const t = window.setInterval(() => {
      n++;
      setImported(n);
      if (n >= rows.length) {
        clearInterval(t);
        setImporting(false);
        addPre(`Imported ${brk.orders!.length} orders, ${rows.length} of ${brk.spots} spots sold`);
        if (x > 0) addPre(`${x} spots unsold. ${fillersSold(brk)} filler slots sold of ${info.y}`);
      }
    }, 110);
  };

  const status = info.state;
  return (
    <>
      <Hero
        art="dice"
        tone="violet"
        vivid
        product
        compact
        badge={{ icon: 'fire', label: `Break #${brk.number}` }}
        chips={
          <>
            <span className="tag"><Icon name="dice" size={13} /> Random team</span>
            <span className="tag"><Icon name="clock" size={13} /> {brk.startsAt}</span>
            <span className={`chip ${status.status === 'done' ? 'chip-good' : status.locked ? 'chip-gold' : ''}`}>{status.label}</span>
          </>
        }
        title={brk.title}
        stats={[
          { label: 'Spot price', value: kr(brk.slotPrice!) },
          { label: 'Sold', value: `${spotsSold(brk)}/${brk.spots}` },
          x > 0 ? { label: 'Fillers', value: `${fillersSold(brk)}/${info.y}` } : { label: 'Box', value: kr(brk.boxPrice) },
        ]}
        actions={<button className="btn btn-outline" onClick={openStreamWindow}><Icon name="popout" size={17} /> Pop out stream view</button>}
        aside={<AvatarStack names={brk.orders!.map((o) => o.buyer)} label="buyers" />}
      />

      {doneOnOpen && info.teamRecord ? (
        <DoneView brk={brk} record={info.teamRecord} filler={info.fillerRecord} onPlayAgain={() => playAgain(info.teamRecord)} />
      ) : !allImported ? (
        <div className="workspace">
          <div className="card stage">
            <Steps labels={steps} current={0} />
            <div className="action-bar">
              <button className="btn btn-primary btn-lg" onClick={importOrders} disabled={importing}>
                {importing ? <><span className="spinner" /> Importing {imported}/{rows.length}…</> : <><Icon name="download" size={18} /> Import buyers from Shopify</>}
              </button>
              <span className="hint">Pulls every paid order for this break product. One row per spot bought.</span>
            </div>
            <ShuffleBoard
              left={rows.slice(0, imported).map((r) => r.buyer)}
              order={[]}
              leftTags={rows.map((r) => r.order)}
              leftLabel="Buyer (purchase order)"
              rightLabel="Team"
              leftPlaceholder="Waiting for Shopify import"
              rightPlaceholder={x > 0 ? 'Filler draw comes first' : 'Load the box checklist'}
            />
          </div>
          <div className="side">
            <FillerPanel brk={brk} info={info} editable={!info.fillerRecord} />
            <FairnessPanel record={null} revealed={false} />
            <LogPanel log={preLog} />
          </div>
        </div>
      ) : x > 0 && !winners ? (
        <FillerStage brk={brk} info={info} steps={steps} preLog={preLog} onDone={setWinners} />
      ) : (
        <TeamStage
          key={run}
          onPlayAgain={playAgain}
          brk={brk}
          info={info}
          steps={steps}
          offset={x > 0 ? 1 : 0}
          preLog={preLog}
          buyers={[...rows.map((r) => r.buyer), ...(winners ?? []).map(entryBuyer)]}
          tags={[...rows.map((r) => r.order), ...(winners ?? []).map(fillerTag)]}
        />
      )}
    </>
  );
}

/** Shuffles the filler buyers; the top X win the unsold spots and join the team draw. */
function FillerStage({ brk, info, steps, preLog, onDone }: { brk: Break; info: Info; steps: string[]; preLog: Log; onDone: (w: string[]) => void }) {
  const x = unsoldCount(brk);
  const [fixed, setFixed] = useState<number | undefined>(undefined);
  const spots = useMemo(() => Array.from({ length: x }, (_, i) => `Open spot ${i + 1}`), [x]);
  const entries = useMemo(() => entriesFrom(brk.fillers), [brk]);
  const draw = useShuffleDraw({
    kind: 'filler',
    title: `Break #${brk.number} · Filler draw`,
    subtitle: `${x} open spots · ${entries.length} filler entries`,
    left: spots,
    right: entries,
    leftLabel: 'Open spot',
    rightLabel: 'Filler entry',
    winTop: x,
    shuffles: fixed,
    breakId: brk.id,
    stage: 'filler',
  });
  const { phase } = draw;
  const winners = draw.order.slice(0, x);

  return (
    <div className="workspace">
      <div className="card stage">
        <Steps labels={steps} current={1} />
        <div className="action-bar" key={phase} style={{ flexWrap: 'wrap' }}>
          {phase === 'ready' && info.state.locked && (
            <FillerLock brk={brk} info={info} onUnlock={(r) => { info.unlock(r); draw.addLog(`Host unlocked the filler draw early: "${r}"`); }} />
          )}
          {phase === 'ready' && !info.state.locked && (
            <>
              <ShuffleModeControl value={fixed} onChange={setFixed} />
              <button className="btn btn-primary btn-lg" onClick={draw.seal}><Icon name="lock" size={18} /> Seal the filler draw</button>
              <span className="hint">The top {x} of {entries.length} filler entries win the open spots.</span>
            </>
          )}
          {(phase === 'sealed' || phase === 'rolling' || phase === 'shuffling') && (
            <>
              <RollProgress phase={phase} dice={draw.dice} rollId={draw.rollId} round={draw.round} total={draw.totalRounds} fixed={fixed} />
              {phase === 'sealed' && (
                <>
                  <button className="btn btn-primary btn-lg" onClick={draw.roll}>{fixed ? <><Icon name="shuffle" size={18} /> Start shuffling</> : <><Icon name="dice" size={18} /> Roll the dice</>}</button>
                  <span style={{ marginLeft: 'auto' }}><VoidButton onVoid={draw.voidDraw} /></span>
                </>
              )}
            </>
          )}
          {phase === 'shuffled' && (
            <>
              <RollProgress phase={phase} dice={draw.dice} rollId={draw.rollId} round={draw.round} total={draw.totalRounds} fixed={fixed} />
              <button className="btn btn-primary btn-lg" onClick={draw.reveal}><Icon name="sparkle" size={18} /> Reveal winners</button>
              <span style={{ marginLeft: 'auto' }}><VoidButton onVoid={draw.voidDraw} /></span>
            </>
          )}
          {phase === 'revealed' && (
            <>
              <span className="chip chip-good"><Icon name="check" size={13} /> {x} filler winners</span>
              <span className="hint">They take the open spots and join the team draw.</span>
              <div className="row" style={{ marginLeft: 'auto' }}>
                <VoidButton onVoid={draw.voidDraw} />
                <button className="btn btn-primary" onClick={() => onDone(winners)}>Continue to team draw <Icon name="arrow" size={16} /></button>
              </div>
            </>
          )}
        </div>
        {phase === 'revealed' ? (
          <RevealGrid pairs={winners.map((w, i) => ({ who: w, what: spots[i], n: i + 1 }))} />
        ) : (
          <div className="board-scroll">
            <ShuffleBoard left={spots} order={draw.order} leftLabel="Open spot" rightLabel="Filler entry" shuffling={phase === 'shuffling'} winTop={x} rowH={32} />
          </div>
        )}
      </div>
      <div className="side">
        <FillerPanel brk={brk} info={info} editable={phase === 'ready'} />
        <FairnessPanel record={draw.record} revealed={phase === 'revealed'} />
        <VoidedPanel voided={draw.voided} />
        <LogPanel log={[...draw.log, ...preLog]} />
      </div>
    </div>
  );
}

function TeamStage({ brk, info, steps, offset, preLog, buyers, tags, onPlayAgain }: { brk: Break; info: Info; steps: string[]; offset: number; preLog: Log; buyers: string[]; tags: string[]; onPlayAgain: (rec: DrawRecord | null) => void }) {
  const [teams, setTeams] = useState<string[]>([]);
  const [view, setView] = useState<'cards' | 'list'>('cards');
  const [fixed, setFixed] = useState<number | undefined>(undefined);
  const checklists = useMemo(getChecklists, []);
  const [box, setBox] = useState(checklists[brk.box] ? brk.box : Object.keys(checklists)[0]);

  const draw = useShuffleDraw({
    kind: 'team',
    title: `Break #${brk.number} · ${brk.title}`,
    subtitle: 'Random team · team draw',
    left: buyers,
    right: teams,
    leftLabel: 'Buyer (purchase order)',
    rightLabel: 'Team',
    shuffles: fixed,
    breakId: brk.id,
    stage: 'team',
  });
  const { phase, addLog } = draw;
  const mismatch = teams.length > 0 && teams.length !== buyers.length;

  const loadChecklist = () => {
    setTeams(checklists[box]);
    addLog(`Checklist loaded: ${box} (${checklists[box].length} teams)`);
  };

  const local = teams.length === 0 ? 0 : phase === 'ready' ? 1 : phase === 'revealed' ? 4 : phase === 'shuffled' ? 3 : 2;
  const step = 1 + offset + local;
  const pairs = draw.order.map((team, i) => ({ who: buyers[i], what: team, n: i + 1 }));
  const canVoid = phase === 'sealed' || phase === 'shuffled' || phase === 'revealed';
  const short = buyers.length < brk.spots;

  let action;
  if (local === 0)
    action = (
      <>
        {short && info.override && (
          <div className="warn-box"><Icon name="alert" size={16} /> {buyers.length} of {brk.spots} spots filled after the early unlock. Every spot needs one team, so load a checklist with {buyers.length} teams.</div>
        )}
        <div className="field" style={{ flex: 1, maxWidth: 380 }}>
          <label>Box checklist</label>
          <select value={box} onChange={(e) => setBox(e.target.value)}>
            {Object.keys(checklists).map((b) => (
              <option key={b} value={b}>{b} ({checklists[b].length} teams)</option>
            ))}
          </select>
        </div>
        <button className="btn btn-primary btn-lg" onClick={loadChecklist}><Icon name="list" size={18} /> Load checklist</button>
        <a className="link" href="#/checklists">Edit checklists <Icon name="arrow" size={14} /></a>
      </>
    );
  else if (local === 1)
    action = mismatch ? (
      <>
        <div className="warn-box" role="alert"><Icon name="bolt" size={16} /> {buyers.length} spots but {teams.length} teams. Every spot needs exactly one team.</div>
        <button className="btn btn-sm" onClick={() => setTeams([])}>Pick another checklist</button>
      </>
    ) : (
      <>
        <ShuffleModeControl value={fixed} onChange={setFixed} />
        <button className="btn btn-primary btn-lg" onClick={draw.seal}><Icon name="lock" size={18} /> Seal the draw</button>
        <span className="hint">Locks both lists, the shuffle setting and a secret seed.</span>
      </>
    );
  else if (local === 2)
    action = (
      <>
        <RollProgress phase={phase} dice={draw.dice} rollId={draw.rollId} round={draw.round} total={draw.totalRounds} fixed={fixed} />
        {phase === 'sealed' && (
          <button className="btn btn-primary btn-lg" onClick={draw.roll}>{fixed ? <><Icon name="shuffle" size={18} /> Start shuffling</> : <><Icon name="dice" size={18} /> Roll the dice</>}</button>
        )}
        {phase === 'sealed' && <span style={{ marginLeft: 'auto' }}><VoidButton onVoid={draw.voidDraw} /></span>}
      </>
    );
  else if (local === 3)
    action = (
      <>
        <RollProgress phase={phase} dice={draw.dice} rollId={draw.rollId} round={draw.round} total={draw.totalRounds} fixed={fixed} />
        <button className="btn btn-primary btn-lg" onClick={draw.reveal}><Icon name="sparkle" size={18} /> Reveal results</button>
        <span style={{ marginLeft: 'auto' }}><VoidButton onVoid={draw.voidDraw} /></span>
      </>
    );
  else
    action = (
      <>
        <span className="chip chip-good"><Icon name="check" size={13} /> Results locked</span>
        <button className="btn btn-primary" onClick={() => onPlayAgain(draw.record)} title="Demo: voids this draw (the proof stays) and lets you roll again">
          <Icon name="dice" size={16} /> Play again
        </button>
        <div className="row" style={{ marginLeft: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <div className="seg" role="group" aria-label="Result view">
            <button className={view === 'cards' ? 'on' : ''} aria-pressed={view === 'cards'} onClick={() => setView('cards')}><Icon name="grid" size={14} /> Cards</button>
            <button className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}><Icon name="rows" size={14} /> List</button>
          </div>
          <button
            className="btn btn-sm"
            onClick={() => downloadCsv(`break-${brk.number}-results.csv`, [['#', 'Order', 'Buyer', 'Team'], ...pairs.map((p, i) => [String(p.n), tags[i], p.who, p.what])])}
          >
            <Icon name="download" size={15} /> Export CSV
          </button>
          <button className="btn btn-sm" onClick={() => addLog('Results written to Shopify orders (simulated)')} title="Simulated in this prototype: adds a log entry only">
            <Icon name="upload" size={15} /> Write to Shopify
          </button>
          <VoidButton onVoid={draw.voidDraw} disabled={!canVoid} />
        </div>
      </>
    );

  return (
    <div className="workspace">
      <div className="card stage">
        <Steps labels={steps} current={step} />
        <div className="action-bar" key={step}>{action}</div>
        {phase === 'revealed' && view === 'cards' ? (
          <RevealGrid pairs={pairs} />
        ) : (
          <ShuffleBoard
            left={buyers}
            order={draw.order}
            leftTags={tags}
            leftLabel="Buyer (purchase order)"
            rightLabel="Team"
            leftPlaceholder="Waiting for Shopify import"
            rightPlaceholder="Load the box checklist"
            shuffling={phase === 'shuffling'}
            done={phase === 'revealed'}
          />
        )}
      </div>
      <div className="side">
        <FairnessPanel record={draw.record} revealed={phase === 'revealed'} />
        <VoidedPanel voided={draw.voided} />
        <LogPanel log={[...draw.log, ...preLog]} />
      </div>
    </div>
  );
}

/** A finished break: saved results, proofs and export. Voiding the team draw reopens the break. */
function DoneView({ brk, record, filler, onPlayAgain }: { brk: Break; record: DrawRecord; filler: DrawRecord | null; onPlayAgain: () => void }) {
  // The sealed roll can be replayed as often as you like; it always lands on the same values.
  const dice = useMemo(() => (record.inputs.shuffles ? null : runShuffleDraw(record.seed, record.inputs).dice), [record]);
  const [replay, setReplay] = useState(0);
  const pairs = record.inputs.left.map((who, i) => ({ who, what: record.result![i], n: i + 1 }));
  const voidIt = (reason: string) => saveDraw({ ...record, voided: { reason, at: Date.now() } });
  return (
    <div className="workspace">
      <div className="card stage">
        <div className="action-bar">
          <span className="chip chip-good"><Icon name="check" size={13} /> Break done</span>
          <span className="hint">Drawn {new Date(record.createdAt).toLocaleString('nb-NO', { dateStyle: 'medium', timeStyle: 'short' })}.</span>
          {dice && (
            <button className="btn btn-primary" onClick={() => setReplay((n) => n + 1)}><Icon name="reset" size={16} /> Replay the roll</button>
          )}
          <button className="btn btn-outline" onClick={onPlayAgain} title="Demo: voids this draw (the proof stays) and lets you roll again">
            <Icon name="dice" size={16} /> Play again
          </button>
          <div className="row" style={{ marginLeft: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button
              className="btn btn-sm"
              onClick={() => downloadCsv(`break-${brk.number}-results.csv`, [['#', 'Buyer', 'Team'], ...pairs.map((p) => [String(p.n), p.who, p.what])])}
            >
              <Icon name="download" size={15} /> Export CSV
            </button>
            <VoidButton onVoid={voidIt} />
          </div>
        </div>
        {dice && (
          <div className="replay-board">
            <Dice values={dice} rollId={replay} showTotal />
          </div>
        )}
        <RevealGrid pairs={pairs} />
      </div>
      <div className="side">
        <FairnessPanel record={record} revealed />
        {filler && (
          <div className="card card-pad stack">
            <h3>Filler draw</h3>
            <span className="muted" style={{ fontSize: 13.5 }}>
              {filler.inputs.left.length} filler winners from {filler.inputs.right.length} entries.
            </span>
            <a className="btn btn-sm btn-outline btn-block" href={`#/proof/${filler.id}`}>Filler draw proof <Icon name="arrow" size={14} /></a>
          </div>
        )}
        <LogPanel log={[...record.log].reverse()} />
      </div>
    </div>
  );
}
