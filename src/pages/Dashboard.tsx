import { useEffect, useRef, useState } from 'react';
import { BREAKS, CHECKLISTS, ORDERS_394, breakBuyers, giveawayEntries, initialPytSlots, kr, uniqueEntrants } from '../lib/data.ts';
import { fillerPrice, spotsSold, spotsTotal, unsoldValue } from '../lib/breaks.ts';
import { breakInfo } from '../lib/useBreak.ts';
import { getChecklists, listDraws, openStreamWindow } from '../lib/store.ts';
import { MEDIA } from '../media.ts';
import Icon from '../components/Icon.tsx';
import Showcase from '../components/Showcase.tsx';
import { CountUp, HoverVideo, Monogram } from '../components/Media.tsx';

// Spots sold per break (sample data, matches the break pages).
const slots403 = initialPytSlots();
const SOLD: Record<string, [number, number]> = Object.fromEntries(BREAKS.map((b) => [b.id, [spotsSold(b), spotsTotal(b)]]));
/** Filler price at the default Y; the break page shows the host's current setting. */
const fillerFrom = (b: (typeof BREAKS)[number]) => fillerPrice(unsoldValue(b), b.fillerSlots);
const open403 = slots403.filter((s) => !s.owner).length;
const HERO: Record<string, { word: string; photo: string }> = {
  '394': { word: 'Draw night', photo: MEDIA.heroKick },
  '403': { word: 'Pick & win', photo: MEDIA.heroTrophy },
  '405': { word: 'Second box', photo: MEDIA.heroKick },
  '408': { word: 'Late show', photo: MEDIA.heroTrophy },
};
const ROTATE_MS = 6000;
const entries = giveawayEntries().length;
const ducks = uniqueEntrants().length;
const teamsInLibrary = Object.values(CHECKLISTS).reduce((a, t) => a + t.length, 0);

const FEATURES = [
  { href: '#/break/394', tone: 'gold', img: MEDIA.featDice, video: MEDIA.featDiceVid, still: 1.2, title: 'Team draw', text: 'Break #394 · Topps Bundesliga Gold. Every team assigned by a sealed roll.' },
  { href: '#/break/403', tone: 'red', img: MEDIA.featBall, video: MEDIA.featBallVid, still: 4.8, title: 'Pick your team', text: `Break #403 · Futera World. ${open403} teams still open, fillers from ${fillerFrom(BREAKS[1])} kr.` },
];
const SCHEDULE = [
  { href: '#/break/394', title: 'Break #394 · Topps Bundesliga', image: MEDIA.cardTopps, left: 'Random team', right: `${SOLD['394'][0]}/${SOLD['394'][1]} sold`, progress: SOLD['394'][0] / SOLD['394'][1] },
  { href: '#/break/403', title: 'Break #403 · Futera World', image: MEDIA.cardFutera, left: 'Pick your team', right: `${SOLD['403'][0]}/${SOLD['403'][1]} sold`, progress: SOLD['403'][0] / SOLD['403'][1] },
  ...BREAKS.slice(2).map((b) => ({ href: `#/break/${b.id}`, title: `Break #${b.number} · ${b.format === 'random' ? 'Topps Bundesliga' : 'Futera World'}`, image: b.format === 'random' ? MEDIA.cardTopps : MEDIA.cardFutera, left: `${b.format === 'random' ? 'Random team' : 'Pick your team'} · ${b.time}`, right: `${SOLD[b.id][0]}/${SOLD[b.id][1]} sold`, progress: SOLD[b.id][0] / SOLD[b.id][1] })),
  { href: '#/wheel', title: 'Wheel of fortune', image: MEDIA.cardWheel, left: 'Giveaway', right: `${entries} entries`, progress: 0 },
  { href: '#/duck', title: 'Duck race', image: MEDIA.cardDuck, left: 'Giveaway', right: `${ducks} ducks`, progress: 0 },
];
// Recent sample orders: the last orders for #394 and the first teams taken in #403.
const ORDERS = [
  ...ORDERS_394.slice(-7).reverse().map((o) => ({ who: o.buyer, what: `bought ${o.qty} spot${o.qty > 1 ? 's' : ''}`, where: 'Break #394', tag: o.order })),
  ...slots403.filter((s) => s.owner).slice(0, 4).map((s) => ({ who: s.owner!, what: `took ${s.team}`, where: 'Break #403', tag: kr(s.price) })),
];

export default function Dashboard() {
  const [fi, setFi] = useState(0);
  const [paused, setPaused] = useState(false);
  const rooms = useRef<HTMLDivElement>(null);
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rotating = !paused && !calm;

  useEffect(() => {
    if (!rotating) return;
    const t = window.setTimeout(() => setFi((i) => (i + 1) % BREAKS.length), ROTATE_MS);
    return () => clearTimeout(t);
  }, [fi, rotating]);

  const draws = listDraws();
  const b = BREAKS[fi];
  const [sold, of] = SOLD[b.id] ?? [0, b.spots];
  const status = breakInfo(b).state;
  const ready = !status.locked;
  const hero = HERO[b.id] ?? HERO['394'];
  const buyers = new Set(BREAKS.flatMap(breakBuyers)).size;
  const seatsSold = Object.values(SOLD).reduce((a, [s]) => a + s, 0);
  const seats = Object.values(SOLD).reduce((a, [, o]) => a + o, 0);
  const pool = BREAKS.reduce((a, x) => a + x.boxPrice, 0);
  const boxes = Object.keys(getChecklists()).length;
  const scroll = (dir: number) => rooms.current?.scrollBy({ left: dir * 300, behavior: 'smooth' });

  const ROOMS = [
    { href: '#/wheel', img: MEDIA.roomWheel, video: MEDIA.roomWheelVid, still: 0.4, tone: 'gold', badge: 'Giveaway', title: 'Wheel of fortune', meta: [['entries', String(entries)], ['spins', '∞']], cta: 'Spin' },
    { href: '#/duck', img: MEDIA.roomDuck, video: MEDIA.roomDuckVid, still: 0.6, tone: 'red', badge: 'Giveaway', title: 'Duck race', meta: [['ducks', String(ducks)], ['length', '10 s']], cta: 'Race' },
    { href: '#/checklists', img: MEDIA.roomBox, video: MEDIA.roomBoxVid, still: 4.2, tone: 'gold', badge: 'Library', title: 'Box checklists', meta: [['boxes', String(boxes)], ['teams', String(teamsInLibrary)]], cta: 'Open' },
    { href: '#/proofs', img: MEDIA.roomShield, video: MEDIA.roomShieldVid, still: 1, tone: 'red', badge: 'Public', title: 'Fairness proofs', meta: [['hash', 'SHA-256'], ['open', 'yes']], cta: 'Verify' },
  ];

  return (
    <div className="neo-dash">
      <div className="neo-main">
        <section
          key={b.id}
          className="neo-hero reveal-up"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <img className="neo-hero-img" src={hero.photo} alt="" />
          <div className="neo-hero-tint" aria-hidden="true" />
          <div className="neo-hero-body">
            <div className="neo-pills">
              <span className="neo-pill live"><i className="live-dot sm" /> {status.label}</span>
              <span className="neo-pill">{b.format === 'random' ? 'Random team' : 'Pick your team'}</span>
              <span className="neo-pill">{b.startsAt}</span>
            </div>
            <h1 className="neo-title">
              <span className="neo-grad">{hero.word}</span>
              <span>{b.title}</span>
            </h1>
            <p className="neo-lede">
              {b.format === 'random'
                ? sold === of
                  ? 'Import the buyers, seal the draw and roll live on stream. Every shuffle is verifiable afterwards.'
                  : `${of - sold} spots unsold, split into filler slots. The filler winners join the team draw.`
                : sold === of
                  ? 'Every team is sold. No filler draw needed.'
                  : `${of - sold} teams unsold. A sealed filler draw lets ${fillerFrom(b)} kr entries win the rest.`}
            </p>
            <div className="neo-actions">
              <a href={`#/break/${b.id}`} className="btn-neon"><Icon name="play" size={16} weight="fill" /> {ready ? 'Run the draw' : 'Open break'}</a>
              <button className="btn-glass" onClick={openStreamWindow}><Icon name="live" size={17} /> Stream view</button>
            </div>
            <div className="neo-dots" role="tablist" aria-label="Featured break">
              {BREAKS.map((x, i) => (
                <button key={x.id} role="tab" aria-selected={i === fi} aria-label={`Break #${x.number}`} className={i === fi ? 'on' : ''} onClick={() => setFi(i)}>
                  {i === fi && rotating && <i style={{ animationDuration: `${ROTATE_MS}ms` }} />}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="feat-grid" aria-label="Tonight's breaks">
          {FEATURES.map((f) => (
            <a key={f.href} href={f.href} className={`feat t-${f.tone}`}>
              <span className="feat-txt"><b>{f.title}</b><span>{f.text}</span></span>
              {calm ? <img src={f.img} alt="" loading="lazy" /> : <HoverVideo src={f.video} poster={f.img} still={f.still} />}
            </a>
          ))}
        </section>

        <a href="#/proofs" className="slim-row">
          <span className="slim-ic"><Icon name="shield" size={34} weight="fill" /></span>
          <b>Fairness proofs</b>
          <span className="slim-txt">Every draw is sealed with a SHA-256 fingerprint before the roll. Anyone can verify it afterwards.</span>
          <Icon name="arrow" size={16} />
        </a>

        <section className="ticket reveal-up" aria-label="Tonight in numbers">
          <div className="tk-face">
            <div className="tk-top">
              <span className="tk-live"><i className="live-dot sm" /> Live tonight</span>
              <span className="tk-admit">Admit all · Doors 20:00</span>
            </div>
            <div className="tk-body">
              <div className="tk-pool">
                <span className="tk-label">Prize pool on the table</span>
                <b className="tk-big"><CountUp value={pool} /><small>kr</small></b>
              </div>
              <div className="tk-seats" aria-label={`${seatsSold} of ${seats} spots sold`}>
                <span className="tk-label">Seats taken <em>{seatsSold}/{seats}</em></span>
                <span className="tk-dots" aria-hidden="true">
                  {Array.from({ length: seats }, (_, i) => <i key={i} className={i < seatsSold ? 'on' : ''} style={{ animationDelay: `${i * 14}ms` }} />)}
                </span>
              </div>
            </div>
            <div className="tk-foot">
              <span><b><CountUp value={buyers} /></b> buyers</span>
              <span className="tk-sep" aria-hidden="true">✦</span>
              <span><b>{BREAKS.length}</b> boxes</span>
              <span className="tk-sep" aria-hidden="true">✦</span>
              <span><b><CountUp value={draws.length} /></b> draws sealed</span>
            </div>
          </div>
          <div className="tk-stub" aria-hidden="true">
            <span className="tk-stub-no">{BREAKS.map((x) => `#${x.number}`).join(' · ')}</span>
            <span className="tk-code">
              {[3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 2].map((w, i) => <i key={i} style={{ width: w }} />)}
            </span>
            <span className="tk-stub-time">20:00</span>
          </div>
        </section>

        <section className="neo-rooms">
          <div className="neo-rooms-head">
            <div>
              <span className="neo-kicker">Giveaways and tools</span>
              <h2 className="neo-h2">Game <span className="neo-grad">rooms</span></h2>
            </div>
            <div className="pager">
              <button className="round-nav" aria-label="Scroll rooms left" onClick={() => scroll(-1)}><Icon name="back" size={16} /></button>
              <button className="round-nav" aria-label="Scroll rooms right" onClick={() => scroll(1)}><Icon name="arrow" size={16} /></button>
            </div>
          </div>
          <div className="room-row" ref={rooms}>
            {ROOMS.map((r, i) => (
              <a key={r.title} href={r.href} className={`room t-${r.tone} reveal-up`} style={{ animationDelay: `${120 + i * 60}ms` }}>
                <span className="room-badge">{r.badge}</span>
                <span className="room-art">{calm ? <img src={r.img} alt="" loading="lazy" /> : <HoverVideo src={r.video} poster={r.img} still={r.still} />}</span>
                <b className="room-title">{r.title}</b>
                <span className="room-meta">{r.meta.map(([k, v]) => <span key={k}><em>{k}</em>{v}</span>)}</span>
                <span className="room-cta">{r.cta}</span>
              </a>
            ))}
          </div>
        </section>

        <section>
          <div className="neo-rooms-head">
            <div>
              <span className="neo-kicker">Tonight</span>
              <h2 className="neo-h2">On the <span className="neo-grad">schedule</span></h2>
            </div>
          </div>
          <div className="scroller">
            {SCHEDULE.map((s) => (
              <a key={s.href} href={s.href} className="wide-card">
                <img src={s.image} alt="" loading="lazy" />
                <span className="wc-shade" />
                <span className="wc-body">
                  <b>{s.title}</b>
                  <span className="wc-meta"><span>{s.left}</span><span>{s.right}</span></span>
                  <span className="wc-bar"><i style={{ width: `${Math.max(s.progress, 0) * 100}%` }} /></span>
                </span>
              </a>
            ))}
          </div>
        </section>

        <section className="panel neo-preview">
          <div className="row-head">
            <h2>Stream preview</h2>
            <button className="see-all" onClick={openStreamWindow}>Pop out</button>
          </div>
          <div className="preview"><Showcase /></div>
        </section>
      </div>

      <aside className="neo-live" aria-label="Tonight's orders and draws">
        <div className="live-head">
          <span className="row"><span className="live-ic"><Icon name="live" size={16} /></span><b>Tonight</b></span>
          <span className="live-online"><CountUp value={buyers} /> buyers</span>
        </div>
        <a href="#/wheel" className="promo-card">
          <span className="promo-art"><span className="prize-tile" aria-hidden="true"><img src={MEDIA.prize} alt="" /></span></span>
          <span className="promo-txt"><b>Rain of prizes</b><span>Every purchase tonight is a ticket in the giveaway wheel.</span></span>
        </a>
        <div className="feed-list">
          {draws.slice(0, 3).map((d) => (
            <a key={d.id} href={`#/proof/${d.id}`} className="feed-item proof">
              <span className="fi-av proof-av"><Icon name="seal" size={15} weight="fill" /></span>
              <span className="fi-txt"><b>{d.title}</b><span>{d.voided ? 'Voided' : d.revealed ? 'Verifiable' : 'Sealed'} · {d.id}</span></span>
            </a>
          ))}
          {ORDERS.map((o, i) => (
            <div key={i} className="feed-item" style={{ animationDelay: `${200 + i * 60}ms` }}>
              <span className="fi-av crest-av"><Monogram name={o.who} /></span>
              <span className="fi-txt"><b>{o.who}</b><span>{o.what} · {o.where}</span></span>
              <span className="fi-time">{o.tag}</span>
            </div>
          ))}
        </div>
        <div className="live-foot">
          <span>Prize pool tonight</span>
          <b className="neo-grad"><CountUp value={pool} format={kr} /></b>
        </div>
      </aside>
    </div>
  );
}
