// Every so often the host pops up from the bottom of the screen, waves,
// says a short line and ducks back down. Skipped while a win is on screen,
// when the tab is hidden, when the companion is switched off, or for
// reduced motion.

import { useEffect, useState } from 'react';
import HostClip from './HostClip.tsx';

const LINES = ['Who is feeling lucky?', 'Good luck tonight!', 'Every draw is sealed first.', 'The wheel is warmed up.', 'Big hits incoming…'];

export default function HostCameo() {
  const [cameo, setCameo] = useState<{ x: number; line: string } | null>(null);
  const [up, setUp] = useState(false);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let t = 0;
    const schedule = (ms: number) => { t = window.setTimeout(show, ms); };
    const show = () => {
      let off = false;
      try { off = localStorage.getItem('bp-companion') === 'off'; } catch { /* ignore */ }
      if (off || document.hidden || document.querySelector('.wb3')) { schedule(15000); return; }
      setCameo({ x: 12 + Math.random() * 56, line: LINES[Math.floor(Math.random() * LINES.length)] });
      window.setTimeout(() => setUp(true), 900); // let the model load before rising
      window.setTimeout(() => setUp(false), 7400);
      window.setTimeout(() => setCameo(null), 8400);
      schedule(55000 + Math.random() * 45000);
    };
    schedule(18000 + Math.random() * 12000);
    return () => clearTimeout(t);
  }, []);

  if (!cameo) return null;
  return (
    <div className={`host-cameo${up ? ' up' : ''}`} style={{ left: `${cameo.x}%` }} aria-hidden="true">
      <div className="host-cameo-bubble">{cameo.line}</div>
      <HostClip className="host-cameo-3d" start="cards" perform every={0} />
    </div>
  );
}
