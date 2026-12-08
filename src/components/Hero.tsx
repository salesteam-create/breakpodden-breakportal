import type { ReactNode } from 'react';
import Icon, { type IconName } from './Icon.tsx';
import { ART, type ArtName, type Tone } from '../art.ts';
import Model3D from '../three/Models.tsx';

interface Props {
  art: ArtName;
  tone?: Tone;
  badge?: { icon: IconName; label: string };
  chips?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  stats?: { label: string; value: ReactNode }[];
  actions?: ReactNode;
  aside?: ReactNode;
  tabs?: ReactNode;
  compact?: boolean;
  /** Kept for older callers; the stage look replaced the photo variants. */
  vivid?: boolean;
  product?: boolean;
}

/** Stage banner at the top of each room: a floating 3D object, badge, chips, title, facts and actions. */
export default function Hero({ art, tone = 'violet', badge, chips, title, lede, stats, actions, aside, tabs, compact }: Props) {
  return (
    <section className={`hero play-hero t-${tone}${compact ? ' compact' : ''}`} data-clip3d>
      <div className="hero-stage" aria-hidden="true">
        <i className="orb o1" /><i className="orb o2" /><i className="spark s1" /><i className="spark s2" /><i className="spark s3" />
        <Model3D name={art} poster={ART[art]} className="hero-model" hoverParent={false} />
      </div>
      <div className="hero-body">
        {badge && <span className="hero-badge"><Icon name={badge.icon} size={14} weight="fill" /> {badge.label}</span>}
        {chips && <div className="hero-chips">{chips}</div>}
        <h1 className="hero-title">{title}</h1>
        {lede && <p className="hero-lede">{lede}</p>}
        {stats && stats.length > 0 && (
          <dl className="hero-meta">
            {stats.map((s) => (
              <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>
            ))}
          </dl>
        )}
        {actions && <div className="hero-actions">{actions}</div>}
        {tabs && <div className="hero-tabs">{tabs}</div>}
      </div>
      {aside && <div className="hero-aside">{aside}</div>}
    </section>
  );
}
