import { TODAY, kr, type Break } from '../lib/data.ts';
import { fillerPrice, fillersSold, spotsSold, spotsTotal, unsoldCount, unsoldValue } from '../lib/breaks.ts';
import { breakInfo, useBreak } from '../lib/useBreak.ts';
import { useStoreVersion } from '../lib/store.ts';
import Hero from '../components/Hero.tsx';
import Icon from '../components/Icon.tsx';
import { MEDIA } from '../media.ts';

const dateLabel = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

function BreakRow({ b }: { b: Break }) {
  const info = useBreak(b);
  const x = unsoldCount(b);
  const sold = spotsSold(b);
  const total = spotsTotal(b);
  const st = info.state;
  const tone = st.status === 'done' ? 'chip-good' : st.locked ? 'chip-gold' : '';
  return (
    <a href={`#/break/${b.id}`} className="brow">
      <img src={b.image} alt="" className="brow-img" />
      <span className="brow-main">
        <span className="brow-top">
          <b>Break #{b.number}</b>
          <span className="tag"><Icon name={b.format === 'random' ? 'dice' : 'ticket'} size={12} /> {b.format === 'random' ? 'Random team' : 'Pick your team'}</span>
          <span className="tag"><Icon name="clock" size={12} /> {b.time}</span>
        </span>
        <span className="brow-title">{b.title}</span>
        <span className="brow-stats">
          <span>{sold}/{total} {b.format === 'random' ? 'spots' : 'teams'} sold</span>
          {x > 0 && <span>{x} unsold · {fillersSold(b)}/{info.y} fillers at {kr(fillerPrice(unsoldValue(b), info.y))}</span>}
          {x === 0 && <span>No fillers needed</span>}
        </span>
      </span>
      <span className="brow-end">
        <span className={`chip ${tone}`}>{st.locked && <Icon name="lock" size={12} />} {st.label}</span>
        <span className="link sm">{st.status === 'done' ? 'Results' : 'Open'} <Icon name="arrow" size={13} /></span>
      </span>
    </a>
  );
}

/** Every break listed for today, imported from the Shopify break products. Run them in any order. */
export default function TodayPage() {
  useStoreVersion();
  const ready = TODAY.filter((b) => !breakInfo(b).state.locked).length;
  return (
    <>
      <Hero
        image={MEDIA.heroKick}
        compact
        badge={{ icon: 'calendar', label: 'Today' }}
        title="Today's breaks"
        lede={`${dateLabel()}. Buyers and fillers come straight from the Shopify break products, so there is no sheet to copy. Run the breaks in any order.`}
        stats={[
          { label: 'Breaks', value: TODAY.length },
          { label: 'Ready to run', value: `${ready}/${TODAY.length}` },
          { label: 'Spots', value: TODAY.reduce((a, b) => a + spotsTotal(b), 0) },
        ]}
      />
      <div className="card">
        <div className="card-head">
          <div>
            <h3>Schedule</h3>
            <span className="muted sm">Synced from Shopify (simulated). Times are the listed start times.</span>
          </div>
          <a className="link sm" href="#/history">History <Icon name="arrow" size={13} /></a>
        </div>
        <div className="brow-list">
          {TODAY.map((b) => <BreakRow key={b.id} b={b} />)}
        </div>
      </div>
    </>
  );
}
