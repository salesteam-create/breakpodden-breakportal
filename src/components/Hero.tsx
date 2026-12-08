import type { ReactNode } from 'react';
import Icon, { type IconName } from './Icon.tsx';

interface Props {
  image: string;
  badge?: { icon: IconName; label: string };
  chips?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  stats?: { label: string; value: ReactNode }[];
  actions?: ReactNode;
  aside?: ReactNode;
  tabs?: ReactNode;
  compact?: boolean;
  vivid?: boolean;
  product?: boolean;
}

/** Photo banner at the top of each room: badge, chips, display title, facts and actions. */
export default function Hero({ image, badge, chips, title, lede, stats, actions, aside, tabs, compact, vivid, product }: Props) {
  return (
    <section className={`hero${compact ? ' compact' : ''}${vivid ? ' vivid' : ''}${product ? ' product' : ''}`}>
      <img className="hero-img" src={image} alt="" />
      <div className="hero-shade" aria-hidden="true" />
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
