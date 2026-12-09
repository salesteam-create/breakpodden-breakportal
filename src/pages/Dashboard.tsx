// Dashboard laid out like a casino lobby: two big promo cards (tonight's breaks
// and the live giveaway with the host), every game, tonight's breaks and a live table.

import { useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { TODAY, CHECKLISTS, ORDERS_394, initialPytSlots, kr, giveawayEntries, uniqueEntrants, breakBuyers, type Break } from '../lib/data.ts';
import { spotsSold, spotsTotal, unsoldCount } from '../lib/breaks.ts';
import { breakInfo } from '../lib/useBreak.ts';
import { getChecklists, listDraws, openStreamWindow } from '../lib/store.ts';
import { setMood } from '../lib/mood.ts';
import { ART } from '../art.ts';
import Glam from '../components/Glam.tsx';
import type { GlamName } from '../art.ts';
import HostClip from '../components/HostClip.tsx';
import Icon from '../components/Icon.tsx';
import { CountUp, Monogram } from '../components/Media.tsx';

const entries = giveawayEntries().length;
const ducks = uniqueEntrants().length;
const teamsInLibrary = Object.values(CHECKLISTS).reduce((a, t) => a + t.length, 0);
const slots403 = initialPytSlots();
// Recent sample orders: the last orders for #394 and the first teams taken in #403.
const ORDERS = [
  ...ORDERS_394.slice(-6).reverse().map((o, i) => ({ who: o.buyer, what: `${o.qty} spot${o.qty > 1 ? 's' : ''}`, where: 'Break #394', tag: o.order, time: `19:${(52 - i * 3).toString().padStart(2, '0')}` })),
  ...slots403.filter((s) => s.owner).slice(0, 4).map((s, i) => ({ who: s.owner!, what: s.team, where: 'Break #403', tag: kr(s.price), time: `19:${(31 - i * 4).toString().padStart(2, '0')}` })),
];
const kind = (b: Break) => (b.format === 'random' ? 'Random team' : 'Pick your team');

/** Pointer tilt + glare for a line-up card; CSS does the drawing. */
function tilt(e: ReactPointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  el.style.setProperty('--rx', `${(0.5 - y) * 9}deg`);
  el.style.setProperty('--ry', `${(x - 0.5) * 11}deg`);
  el.style.setProperty('--gx', `${x * 100}%`);
  el.style.setProperty('--gy', `${y * 100}%`);
}
function untilt(e: ReactPointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
}

function BreakCard({ t, i, next }: { t: Break; i: number; next: boolean }) {
  const s = breakInfo(t).state;
  const sold = spotsSold(t);
  const total = spotsTotal(t);
  const unit = t.format === 'random' ? 'spots' : 'teams';
  const done = s.status === 'done';
  return (
    <a
      href={`#/break/${t.id}`}
      className={`lb-break s-${s.status}${s.locked ? ' locked' : ''}${next && !done ? ' is-next' : ''} n${i % 4}`}
      style={{ '--d': `${i * 70}ms` } as CSSProperties}
      onPointerMove={tilt}
      onPointerLeave={untilt}
      onPointerEnter={() => setMood('hop', 700)}
      aria-label={`Break ${t.number}, ${t.title}, ${t.time}. ${kind(t)}. ${sold} of ${total} ${unit} sold. ${s.label}.`}
    >
      <span className="lb-break-glare" aria-hidden="true" />
      <span className="lb-break-top">
        <b>#{t.number}</b>
        <span className="lb-break-time"><Icon name="clock" size={13} /> {t.time}</span>
      </span>
      {next && !done && <span className="lb-break-next"><i className="cb-live" /> Next up</span>}
      <span className="lb-break-stage" aria-hidden="true">
        <span className="lb-break-spot" />
        <img src={t.image} alt="" draggable={false} />
        <span className="lb-break-floor" />
      </span>
      <span className="lb-break-body">
        <span className="lb-break-title">{t.title}</span>
        <span className="lb-break-kind"><Icon name={t.format === 'random' ? 'dice' : 'ticket'} size={13} /> {kind(t)}</span>
        <span className="lb-break-sold"><b>{sold}</b>/{total} {unit} sold</span>
        <span className="lb-meter"><i style={{ width: `${(sold / total) * 100}%` }} /></span>
        <span className="lb-break-foot">
          <span className="lb-break-status">{s.locked && <Icon name="lock" size={12} />} {s.label}</span>
          <span className="lb-break-go">{done ? 'View' : 'Open'} <Icon name="arrow" size={14} /></span>
        </span>
      </span>
    </a>
  );
}

export default function Dashboard() {
  const draws = listDraws();
  const [allActivity, setAllActivity] = useState(false);
  const buyers = new Set(TODAY.flatMap(breakBuyers)).size;
  const pool = TODAY.reduce((a, t) => a + t.boxPrice, 0);
  const boxes = Object.keys(getChecklists()).length;
  const ready = TODAY.filter((t) => !breakInfo(t).state.locked && breakInfo(t).state.status !== 'done');
  const next = ready[0] ?? TODAY[0];
  const random = TODAY.find((t) => t.format === 'random')!;
  const pyt = TODAY.find((t) => t.format === 'pyt')!;

  const GAMES: { href: string; model: GlamName; poster: string; tone: string; title: string; meta: string }[] = [
    { href: `#/break/${random.id}`, model: 'dice', poster: ART.dice, tone: 'violet', title: 'Dice draw', meta: `#${random.number} · ${spotsSold(random)} spots` },
    { href: `#/break/${pyt.id}`, model: 'jersey', poster: ART.jersey, tone: 'lime', title: 'Pick team', meta: `#${pyt.number} · ${unsoldCount(pyt)} open` },
    { href: '#/wheel', model: 'wheel', poster: ART.wheel, tone: 'teal', title: 'Wheel', meta: `${entries} entries` },
    { href: '#/duck', model: 'duck', poster: ART.duck, tone: 'blue', title: 'Duck race', meta: `${ducks} ducks` },
    { href: '#/checklists', model: 'cards', poster: ART.cards, tone: 'pink', title: 'Checklists', meta: `${boxes} boxes · ${teamsInLibrary} teams` },
    { href: '#/proofs', model: 'shield', poster: ART.shield, tone: 'orange', title: 'Proofs', meta: `${draws.length} sealed` },
  ];


  return (
    <div className="lobby cb">
      <section className="cb-top" aria-label="Tonight">
        <a href={`#/break/${next.id}`} className="cb-hero" data-clip3d onPointerEnter={() => setMood('wave', 1600)}>
          <span className="cb-deco" aria-hidden="true">
            <i className="cb-orb o1" /><i className="cb-orb o2" />
            <i className="cb-arc a1" /><i className="cb-arc a2" />
            <i className="cb-pedestal" />
          </span>
          <Glam name="cards" className="cb-hero-cards" delay={1.2} sparkle={false} />
          <span className="cb-hero-copy">
            <small>Tonight · {ready.length} of {TODAY.length} ready</small>
            <b>Tonight's<br />breaks</b>
            <span className="cb-sub"><CountUp value={pool} format={kr} /> in boxes · {buyers} buyers</span>
            <span className="cb-next">
              <img src={next.image} alt="" />
              <span className="cb-next-txt">
                <small>Next up · {next.time}</small>
                <b>#{next.number} {next.title}</b>
                <span className="cb-next-meter"><i style={{ width: `${(spotsSold(next) / spotsTotal(next)) * 100}%` }} /></span>
                <span className="cb-next-meta">{spotsSold(next)} of {spotsTotal(next)} spots sold</span>
              </span>
            </span>
            <span className="cb-cta">Open break #{next.number}</span>
          </span>
          <Glam name="chest" className="cb-hero-prop" />
          <Glam name="coin" className="cb-coin k1" delay={0.8} sparkle={false} />
          <Glam name="coin" className="cb-coin k2" delay={2.3} sparkle={false} />
        </a>

        <a href="#/wheel" className="cb-promo" data-clip3d onPointerEnter={() => setMood('wave', 1600)}>
          <span className="cb-deco" aria-hidden="true">
            <i className="cb-orb o3" /><i className="cb-orb o4" />
            <i className="cb-arc a3" /><i className="cb-arc a4" />
            <i className="cb-pedestal pp" />
          </span>
          <Glam name="dice" className="cb-promo-wheel" delay={1.6} sparkle={false} />
          <span className="cb-promo-copy">
            <small><i className="cb-live" />Live giveaway</small>
            <b>{entries} entries<br />on the wheel</b>
            <span className="cb-faces">
              {uniqueEntrants().slice(0, 4).map((n) => <span key={n} className="cb-face"><Monogram name={n} size={30} /></span>)}
              <span className="cb-face more">+{Math.max(0, ducks - 4)}</span>
            </span>
            <span className="cb-cta">Spin now</span>
          </span>
          <HostClip className="cb-host" label="The Break Portal host" start="cards" />
        </a>
      </section>

      <section aria-labelledby="games-h">
        <div className="lb-head">
          <h2 id="games-h"><span className="lb-ico i-lime"><Icon name="fire" size={16} weight="fill" /></span>All games</h2>
          <span className="dim" style={{ fontSize: 13 }}>{GAMES.length} games</span>
        </div>
        {(
          <div className="lb-games">
            {GAMES.map((g, i) => (
              <a key={g.href} href={g.href} className={`lb-game t-${g.tone}`} style={{ '--d': `${i * 50}ms` } as CSSProperties} data-clip3d onPointerEnter={() => setMood('hop', 900)}>
                <b className="lb-game-title">{g.title}</b>
                <Glam name={g.model} className="lb-game-glam" delay={i * 0.7} />
                <span className="lb-game-meta">{g.meta}</span>
              </a>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="tonight-h">
        <div className="lb-head">
          <h2 id="tonight-h"><span className="lb-ico i-pink"><Icon name="box" size={16} weight="fill" /></span>Tonight's line-up</h2>
          <a href="#/today" className="lb-pill">All of today</a>
        </div>
        <div className="lb-breaks">
          {TODAY.map((t, i) => <BreakCard key={t.id} t={t} i={i} next={t.id === next.id} />)}
        </div>
      </section>

      <section aria-labelledby="latest-h">
        <div className="lb-head">
          <h2 id="latest-h"><span className="lb-ico i-blue"><Icon name="bolt" size={16} weight="fill" /></span>Latest activity</h2>
          <button className="lb-pill" onClick={openStreamWindow}><Icon name="live" size={14} /> Stream view</button>
        </div>
        <div className="lb-table-scroll">
          <div className={`lb-table${allActivity ? ' all' : ''}`} role="table" aria-label="Latest orders and draws">
            <div className="lb-tr lb-th" role="row">
              <span role="columnheader">Buyer</span><span role="columnheader">Time</span><span role="columnheader">Break</span><span role="columnheader">Took</span><span role="columnheader">Order</span>
            </div>
            {draws.slice(0, 3).map((d) => (
              <a key={d.id} href={`#/proof/${d.id}`} className="lb-tr is-proof" role="row">
                <span role="cell" className="lb-who"><span className="lb-av seal"><Icon name="seal" size={14} weight="fill" /></span><span className="lb-ell">{d.title}</span></span>
                <span role="cell" className="dim">Sealed</span>
                <span role="cell">{d.id}</span>
                <span role="cell"><em className={`lb-tag ${d.revealed ? 'g' : 'v'}`}>{d.voided ? 'Voided' : d.revealed ? 'Verifiable' : 'Sealed'}</em></span>
                <span role="cell" className="dim">Proof</span>
              </a>
            ))}
            {ORDERS.map((o, i) => (
              <div key={i} className="lb-tr" role="row">
                <span role="cell" className="lb-who"><span className="lb-av"><Monogram name={o.who} /></span><span className="lb-ell">{o.who}</span></span>
                <span role="cell" className="dim">{o.time}</span>
                <span role="cell">{o.where}</span>
                <span role="cell"><em className={`lb-tag ${i % 3 === 0 ? 'v' : i % 3 === 1 ? 'b' : 'g'}`}>{o.what}</em></span>
                <span role="cell" className="dim">{o.tag}</span>
              </div>
            ))}
          </div>
        </div>
        {!allActivity && <button type="button" className="lb-more" onClick={() => setAllActivity(true)}>Show all activity <Icon name="caret" size={14} /></button>}
        <p className="lb-foot dim">Sample orders. The Shopify connection is simulated in this prototype.</p>
      </section>
    </div>
  );
}
