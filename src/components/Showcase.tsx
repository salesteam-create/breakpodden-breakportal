// Looping preview of the four stream scenes on the dashboard. Decorative only:
// it uses sample names and never touches a real draw.

import { useEffect, useState, type CSSProperties } from 'react';
import { CHECKLISTS, uniqueEntrants } from '../lib/data.ts';
import Wheel, { landingRotation } from './Wheel.tsx';
import DuckRace from './DuckRace.tsx';

const SCENE_MS = 6000;
const SCENES = [
  { key: 'cards', label: 'Team draw', note: 'Cards drop into place' },
  { key: 'wheel', label: 'Wheel of fortune', note: 'One segment per entry' },
  { key: 'reel', label: 'Filler draw', note: 'Top entries win a spot' },
  { key: 'duck', label: 'Duck race', note: 'Finishing order sealed first' },
];
const PEOPLE = uniqueEntrants();
const TEAMS = Object.values(CHECKLISTS)[0] ?? [];

function CardsScene() {
  return (
    <div className="sc-cards">
      {TEAMS.slice(0, 6).map((t, i) => (
        <div key={t} className="sc-card" style={{ animationDelay: `${0.25 + i * 0.32}s` }}>
          <span className="n">#{String(i + 1).padStart(2, '0')}</span>
          <b>{t}</b>
          <span className="who">{PEOPLE[(i * 3) % PEOPLE.length]}</span>
        </div>
      ))}
    </div>
  );
}

function WheelScene() {
  const names = PEOPLE.slice(0, 12);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const a = window.setTimeout(() => { setSpinning(true); setRotation(landingRotation(0, 7, names.length, 0.2)); }, 250);
    const b = window.setTimeout(() => { setSpinning(false); setDone(true); }, 3850);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [names.length]);
  return (
    <div className="sc-wheel">
      <Wheel entries={names} rotation={rotation} size={290} spinning={spinning} winner={done ? 7 : null} duration={3600} />
      {done && <div className="sc-win"><span>Winner</span><b>{names[7]}</b></div>}
    </div>
  );
}

function ReelScene() {
  const rows = Array.from({ length: 34 }, (_, i) => `${PEOPLE[(i * 5 + 3) % PEOPLE.length]} · F${String(10 + ((i * 7) % 69)).padStart(2, '0')}`);
  return (
    <div className="sc-reel">
      <div className="sc-reel-window" style={{ height: 170 }}>
        <div className="sc-reel-list" style={{ '--to': `-${(rows.length - 5) * 34}px` } as CSSProperties}>
          {rows.map((r, i) => <div key={i} style={{ height: 34 }}>{r}</div>)}
        </div>
        <div className="sc-reel-frame" style={{ top: 0, height: 102 }}><span>Top 3 win a spot</span></div>
      </div>
    </div>
  );
}

function DuckScene() {
  const ducks = PEOPLE.slice(2, 7);
  const [start] = useState(() => Date.now() + 200);
  return (
    <div className="sc-duck">
      <DuckRace ducks={ducks} order={[ducks[3], ducks[0], ducks[4], ducks[1], ducks[2]]} duration={4} startedAt={start} height={200} board={false} />
    </div>
  );
}

export default function Showcase() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setI((n) => (n + 1) % SCENES.length), SCENE_MS);
    return () => clearTimeout(t);
  }, [i]);
  const s = SCENES[i];
  return (
    <div className="showcase">
      <div key={i} className="showcase-stage">
        {s.key === 'cards' && <CardsScene />}
        {s.key === 'wheel' && <WheelScene />}
        {s.key === 'reel' && <ReelScene />}
        {s.key === 'duck' && <DuckScene />}
      </div>
      <div className="showcase-bar">
        <div><b>{s.label}</b><span>{s.note}</span></div>
        <div className="showcase-dots">
          {SCENES.map((sc, n) => (
            <button key={sc.key} className={n === i ? 'on' : ''} aria-label={sc.label} onClick={() => setI(n)}>
              {n === i && <i style={{ animationDuration: `${SCENE_MS}ms` }} />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
