// Dashboard laid out like a casino lobby: two big promo cards (tonight's breaks
// and the live giveaway with the host), every game, tonight's breaks and a live table.

import type { CSSProperties } from 'react';
import { TODAY, CHECKLISTS, ORDERS_394, initialPytSlots, kr, giveawayEntries, uniqueEntrants, breakBuyers, type Break } from '../lib/data.ts';
import { spotsSold, spotsTotal, unsoldCount } from '../lib/breaks.ts';
import { breakInfo } from '../lib/useBreak.ts';
import { getChecklists, listDraws, openStreamWindow } from '../lib/store.ts';
import { setMood } from '../lib/mood.ts';
import { ART, PROPS } from '../art.ts';
import Model3D, { type ModelName } from '../three/Models.tsx';
import Host from '../three/Host.tsx';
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

export default function Dashboard() {
  const draws = listDraws();
  const buyers = new Set(TODAY.flatMap(breakBuyers)).size;
  const pool = TODAY.reduce((a, t) => a + t.boxPrice, 0);
  const boxes = Object.keys(getChecklists()).length;
  const ready = TODAY.filter((t) => !breakInfo(t).state.locked && breakInfo(t).state.status !== 'done');
  const next = ready[0] ?? TODAY[0];
  const random = TODAY.find((t) => t.format === 'random')!;
  const pyt = TODAY.find((t) => t.format === 'pyt')!;

  const GAMES: { href: string; model: ModelName; poster: string; tone: string; title: string; meta: string }[] = [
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
          <span className="cb-chips" aria-hidden="true">
            <span className="cb-stack k1">{[0, 1, 2, 3, 4].map((i) => <i key={i} className="cb-chip" />)}</span>
            <span className="cb-stack k2">{[0, 1, 2].map((i) => <i key={i} className="cb-chip" />)}</span>
            <i className="cb-chip lone" />
          </span>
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
          <Model3D name="chest" poster={PROPS.chest} motion="bob" className="cb-hero-prop" />
          <Model3D name="coin" poster={PROPS.coin} motion="spin" turn={1.2} className="cb-coin k1" hoverParent={false} />
          <Model3D name="coin" poster={PROPS.coin} motion="spin" turn={2.6} className="cb-coin k2" hoverParent={false} />
        </a>

        <a href="#/wheel" className="cb-promo" data-clip3d onPointerEnter={() => setMood('wave', 1600)}>
          <span className="cb-deco" aria-hidden="true">
            <i className="cb-orb o3" /><i className="cb-orb o4" />
            <i className="cb-arc a3" /><i className="cb-arc a4" />
            <i className="cb-pedestal pp" />
          </span>
          <Model3D name="wheel" poster={ART.wheel} motion="sway" turn={0.5} className="cb-promo-wheel" hoverParent={false} />
          <span className="cb-promo-copy">
            <small><i className="cb-live" />Live giveaway</small>
            <b>{entries} entries<br />on the wheel</b>
            <span className="cb-faces">
              {uniqueEntrants().slice(0, 4).map((n) => <span key={n} className="cb-face"><Monogram name={n} size={30} /></span>)}
              <span className="cb-face more">+{Math.max(0, ducks - 4)}</span>
            </span>
            <span className="cb-cta">Spin now</span>
          </span>
          <Host className="cb-host" framing="bust" face={-0.35} label="The Break Portal host" />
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
                <Model3D name={g.model} poster={g.poster} turn={(i % 3) * 0.4 - 0.4} className="lb-game-model" />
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
                    {TODAY.map((t, i) => {
            const s = breakInfo(t).state;
            const p = spotsSold(t) / spotsTotal(t);
            return (
              <a key={t.id} href={`#/break/${t.id}`} className={`lb-break s-${s.status}${s.locked ? ' locked' : ''} n${i % 4}`}>
                <span className="lb-break-top"><b>#{t.number}</b><span>{t.time}</span></span>
                <img src={t.image} alt="" />
                <span className="lb-break-body">
                  <span className="lb-break-title">{t.title}</span>
                  <span className="lb-break-kind">{kind(t)}</span>
                  <span className="lb-meter" aria-label={`${spotsSold(t)} of ${spotsTotal(t)} sold`}><i style={{ width: `${p * 100}%` }} /></span>
                  <span className="lb-break-status">{s.locked && <Icon name="lock" size={12} />} {s.label}</span>
                </span>
              </a>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="latest-h">
        <div className="lb-head">
          <h2 id="latest-h"><span className="lb-ico i-blue"><Icon name="bolt" size={16} weight="fill" /></span>Latest activity</h2>
          <button className="lb-pill" onClick={openStreamWindow}><Icon name="live" size={14} /> Stream view</button>
        </div>
        <div className="lb-table-scroll">
          <div className="lb-table" role="table" aria-label="Latest orders and draws">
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
        <p className="lb-foot dim">Sample orders. The Shopify connection is simulated in this prototype.</p>
      </section>
    </div>
  );
}
