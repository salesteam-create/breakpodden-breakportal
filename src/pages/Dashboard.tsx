import { useState, type CSSProperties, type PointerEvent } from 'react';
import { TODAY, CHECKLISTS, ORDERS_394, initialPytSlots, kr, giveawayEntries, uniqueEntrants, breakBuyers, type Break } from '../lib/data.ts';
import { fillerPrice, spotsSold, spotsTotal, unsoldCount, unsoldValue } from '../lib/breaks.ts';
import { breakInfo } from '../lib/useBreak.ts';
import { getChecklists, listDraws, openStreamWindow } from '../lib/store.ts';
import { setMood } from '../lib/mood.ts';
import { icon, PROPS, type ArtName, type Tone } from '../art.ts';
import Puffin from '../three/Puffin.tsx';
import Icon from '../components/Icon.tsx';
import { CountUp, Monogram } from '../components/Media.tsx';

const entries = giveawayEntries().length;
const ducks = uniqueEntrants().length;
const teamsInLibrary = Object.values(CHECKLISTS).reduce((a, t) => a + t.length, 0);
const slots403 = initialPytSlots();
// Recent sample orders: the last orders for #394 and the first teams taken in #403.
const ORDERS = [
  ...ORDERS_394.slice(-6).reverse().map((o) => ({ who: o.buyer, what: `bought ${o.qty} spot${o.qty > 1 ? 's' : ''}`, where: 'Break #394', tag: o.order })),
  ...slots403.filter((s) => s.owner).slice(0, 4).map((s) => ({ who: s.owner!, what: `took ${s.team}`, where: 'Break #403', tag: kr(s.price) })),
];
const kind = (b: Break) => (b.format === 'random' ? 'Random team' : 'Pick your team');

/** Card that leans towards the pointer, like a game tile picked up off the table. */
function tilt(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -10}deg`);
  e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 12}deg`);
}
const untilt = (e: PointerEvent<HTMLElement>) => {
  e.currentTarget.style.removeProperty('--rx');
  e.currentTarget.style.removeProperty('--ry');
};

export default function Dashboard() {
  const [fi, setFi] = useState(() => Math.max(0, TODAY.findIndex((b) => !breakInfo(b).state.locked && breakInfo(b).state.status !== 'done')));
  const b = TODAY[fi];
  const st = breakInfo(b).state;
  const sold = spotsSold(b);
  const of = spotsTotal(b);
  const x = unsoldCount(b);
  const draws = listDraws();
  const buyers = new Set(TODAY.flatMap(breakBuyers)).size;
  const pool = TODAY.reduce((a, t) => a + t.boxPrice, 0);
  const boxes = Object.keys(getChecklists()).length;
  const ready = TODAY.filter((t) => !breakInfo(t).state.locked && breakInfo(t).state.status !== 'done').length;
  const random = TODAY.find((t) => t.format === 'random')!;
  const pyt = TODAY.find((t) => t.format === 'pyt')!;

  const GAMES: { href: string; art: ArtName; tone: Tone; title: string; meta: string; cta: string }[] = [
    { href: `#/break/${random.id}`, art: 'dice', tone: 'violet', title: 'Dice draw', meta: `Break #${random.number} · ${spotsSold(random)} spots`, cta: 'Roll' },
    { href: `#/break/${pyt.id}`, art: 'jersey', tone: 'lime', title: 'Pick your team', meta: `Break #${pyt.number} · ${unsoldCount(pyt)} teams open`, cta: 'Open board' },
    { href: '#/wheel', art: 'wheel', tone: 'gold', title: 'Prize wheel', meta: `${entries} entries`, cta: 'Spin' },
    { href: '#/duck', art: 'duck', tone: 'blue', title: 'Duck race', meta: `${ducks} ducks`, cta: 'Race' },
    { href: '#/checklists', art: 'cards', tone: 'pink', title: 'Checklists', meta: `${boxes} boxes · ${teamsInLibrary} teams`, cta: 'Browse' },
    { href: '#/proofs', art: 'shield', tone: 'orange', title: 'Fair proofs', meta: `${draws.length} sealed draws`, cta: 'Verify' },
  ];

  return (
    <div className="pd">
      <div className="pd-main">
        <section className="pd-hero" aria-label="Featured break">
          <div className="pd-hero-floor" aria-hidden="true"><i /><i /><i /></div>
          <div className="pd-hero-copy">
            <span className="pd-kicker"><i className="live-dot sm" /> {ready} of {TODAY.length} breaks ready tonight</span>
            <h1 className="pd-title">
              <span>Break #{b.number}</span>
              <em>{b.title}</em>
            </h1>
            <div className="pd-facts">
              <span><b>{b.time}</b>starts</span>
              <span><b>{sold}/{of}</b>{b.format === 'random' ? 'spots' : 'teams'} sold</span>
              <span><b>{x > 0 ? kr(fillerPrice(unsoldValue(b), breakInfo(b).y)) : 'None'}</b>filler price</span>
            </div>
            <p className="pd-lede">
              {st.status === 'done'
                ? 'This break is done. The results and the proof are saved.'
                : st.locked
                  ? `${x} ${b.format === 'random' ? 'spots' : 'teams'} unsold. The draw unlocks when every filler slot is sold.`
                  : x > 0
                    ? 'Fillers are sold out. Run the filler draw first, then the team draw.'
                    : 'Sold out. Import the buyers, seal the draw and roll live on stream.'}
            </p>
            <div className="pd-actions">
              <a href={`#/break/${b.id}`} className="btn btn-primary btn-lg"><Icon name="play" size={17} weight="fill" /> {st.status === 'done' ? 'See results' : st.locked ? 'Open break' : 'Run the draw'}</a>
              <button className="btn btn-glass" onClick={openStreamWindow}><Icon name="live" size={17} /> Stream view</button>
            </div>
            <div className="pd-pick" role="tablist" aria-label="Tonight's breaks">
              {TODAY.map((t, i) => (
                <button key={t.id} role="tab" aria-selected={i === fi} className={i === fi ? 'on' : ''} onClick={() => { setFi(i); setMood('hop', 1100); }}>
                  <img src={t.image} alt="" />
                  <span><b>#{t.number}</b><small>{breakInfo(t).state.status === 'done' ? 'Done' : breakInfo(t).state.locked ? 'Fillers' : t.time}</small></span>
                </button>
              ))}
            </div>
          </div>
          <div className="pd-hero-host">
            <Puffin className="pd-puffin" face={-0.25} onClick={() => setMood('celebrate', 2200)} label="Puffin, the Break Portal host. Click to cheer." />
            <img className="pd-box" src={b.image} alt={`${b.title} box`} key={b.id} />
          </div>
        </section>

        <section aria-labelledby="games-h">
          <div className="pd-head">
            <h2 id="games-h">Games and tools</h2>
            <span className="dim">Every draw is sealed before it runs</span>
          </div>
          <div className="pd-games">
            {GAMES.map((g, i) => (
              <a key={g.href} href={g.href} className={`pd-game t-${g.tone}`} style={{ '--d': `${i * 60}ms` } as CSSProperties} onPointerMove={tilt} onPointerLeave={untilt}>
                <img src={icon(g.art)} alt="" />
                <b>{g.title}</b>
                <span className="pd-game-meta">{g.meta}</span>
                <span className="pd-game-cta">{g.cta} <Icon name="arrow" size={13} /></span>
              </a>
            ))}
          </div>
        </section>

        <section aria-labelledby="tonight-h">
          <div className="pd-head">
            <h2 id="tonight-h">Tonight's line-up</h2>
            <a href="#/today" className="link sm">All of today <Icon name="arrow" size={13} /></a>
          </div>
          <div className="pd-lineup">
            {TODAY.map((t) => {
              const s = breakInfo(t).state;
              const p = spotsSold(t) / spotsTotal(t);
              return (
                <a key={t.id} href={`#/break/${t.id}`} className={`pd-break s-${s.status}${s.locked ? ' locked' : ''}`} onPointerMove={tilt} onPointerLeave={untilt}>
                  <span className="pd-break-art"><img src={t.image} alt="" /></span>
                  <span className="pd-break-body">
                    <span className="pd-break-top"><b>#{t.number}</b><span>{t.time}</span></span>
                    <span className="pd-break-title">{t.title}</span>
                    <span className="pd-break-kind">{kind(t)}</span>
                    <span className="pd-meter" aria-label={`${spotsSold(t)} of ${spotsTotal(t)} sold`}><i style={{ width: `${p * 100}%` }} /></span>
                    <span className="pd-break-status">{s.locked && <Icon name="lock" size={12} />} {s.label}</span>
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="pd-rail" aria-label="Tonight's orders and draws">
        <div className="pd-pool">
          <img className="pd-pool-chest" src={PROPS.chest} alt="" />
          <span>Boxes on the table tonight</span>
          <b><CountUp value={pool} format={kr} /></b>
          <span className="pd-pool-row"><span><b><CountUp value={buyers} /></b> buyers</span><span><b>{TODAY.length}</b> breaks</span><span><b>{draws.length}</b> sealed</span></span>
        </div>
        <div className="pd-feed">
          <div className="pd-feed-head"><b>Latest</b><span className="dim">sample orders</span></div>
          {draws.slice(0, 3).map((d) => (
            <a key={d.id} href={`#/proof/${d.id}`} className="pd-feed-item proof">
              <span className="pd-av seal"><Icon name="seal" size={15} weight="fill" /></span>
              <span className="pd-feed-txt"><b>{d.title}</b><span>{d.voided ? 'Voided' : d.revealed ? 'Verifiable' : 'Sealed'} · {d.id}</span></span>
            </a>
          ))}
          {ORDERS.map((o, i) => (
            <div key={i} className="pd-feed-item" style={{ '--d': `${200 + i * 50}ms` } as CSSProperties}>
              <span className="pd-av"><Monogram name={o.who} /></span>
              <span className="pd-feed-txt"><b>{o.who}</b><span>{o.what} · {o.where}</span></span>
              <span className="pd-feed-tag">{o.tag}</span>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
