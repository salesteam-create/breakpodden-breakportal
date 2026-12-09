// A polished lobby prop: a crisp rendered image that floats, catches a soft
// light sweep (clipped to its own outline) and twinkles now and then.
import type { CSSProperties } from 'react';
import { GLAM, type GlamName } from '../art.ts';

export default function Glam({ name, className = '', delay = 0, sparkle = true }: { name: GlamName; className?: string; delay?: number; sparkle?: boolean }) {
  const src = GLAM[name];
  return (
    <span className={`glam ${className}`} style={{ '--gd': `${-delay}s`, '--gsrc': `url("${src}")` } as CSSProperties} aria-hidden="true">
      <span className="glam-shadow" />
      <span className="glam-float">
        <span className="glam-pop">
          <img src={src} alt="" draggable={false} decoding="async" />
          <span className="glam-shine" />
        </span>
      </span>
      {sparkle && (
        <>
          <i className="glam-spark k1" />
          <i className="glam-spark k2" />
          <i className="glam-spark k3" />
        </>
      )}
    </span>
  );
}
