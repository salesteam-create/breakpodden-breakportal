// The host who keeps you company in the corner of every screen.
// It reacts to the draw (through the shared mood) and offers short, factual tips.

import { useEffect, useState } from 'react';
import HostClip from './HostClip.tsx';
import { onMood } from '../lib/mood.ts';
import Icon from './Icon.tsx';
import { GLAM } from '../art.ts';

const TIPS: Record<string, string[]> = {
  '': ['Hi! Pick a break to start the show.', 'Every draw is sealed before the roll.'],
  today: ['Breaks can run in any order.', 'Locked breaks wait for their fillers to sell.'],
  history: ['Search by break number or buyer.', 'Every past draw links to its proof.'],
  break: ['Seal first, then roll. The seal fixes the result.', 'Pop out the stream view for OBS.'],
  wheel: ['More purchases, bigger slice.', 'Add buyers from any break.'],
  duck: ['The finish order is sealed before GO.', 'One duck per buyer keeps it even.'],
  checklists: ['Paste a checklist to add a new box.'],
  proofs: ['Anyone can re-check a proof here.'],
  proof: ['Same seed, same result. That is the proof.'],
};
const KEY = 'bp-companion';

/** Speech bubble that pops up and types its line out; the full text reserves the space. */
function Bubble({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(text.length); return; }
    let i = 0;
    const t = window.setInterval(() => { i += 1; setN(i); if (i >= text.length) clearInterval(t); }, 28);
    return () => clearInterval(t);
  }, [text]);
  return (
    <div className="bubble" role="status" aria-label={text}>
      <span aria-hidden="true">{text.slice(0, n)}</span>
      <span className="bubble-rest" aria-hidden="true">{text.slice(n)}</span>
    </div>
  );
}

export default function Companion({ section, docked }: { section: string; docked?: boolean }) {
  const tips = TIPS[section] ?? TIPS[''];
  const [line, setLine] = useState<string | null>(null);
  const [tip, setTip] = useState(0);
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem(KEY) === 'off'; } catch { return false; }
  });

  useEffect(() => {
    setTip(0);
    setLine(tips[0]);
    const t = window.setTimeout(() => setLine(null), 5200);
    return () => clearTimeout(t);
  }, [section]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let t = 0;
    const off = onMood((e) => {
      if (!e.line) return;
      setLine(e.line);
      clearTimeout(t);
      t = window.setTimeout(() => setLine(null), Math.max(3200, e.hold || 0));
    });
    return () => { off(); clearTimeout(t); };
  }, []);

  const toggle = (v: boolean) => {
    setHidden(v);
    try { localStorage.setItem(KEY, v ? 'off' : 'on'); } catch { /* per-visit only */ }
  };

  if (hidden)
    return (
      <button className={`companion-peek${docked ? ' docked' : ''}`} onClick={() => toggle(false)} aria-label="Show the host" title="Show the host">
        <img src={GLAM.coin} alt="" draggable={false} />
      </button>
    );

  return (
    <div className={`companion${docked ? ' docked' : ''}`}>
      {line && <Bubble key={line} text={line} />}
      <HostClip
        className="companion-3d"
        label="The host. Click for a tip"
        every={docked ? 9000 : 14000}
        onClick={() => {
          const n = (tip + 1) % tips.length;
          setTip(n);
          setLine(tips[n]);
        }}
      />
      <button className="companion-x" onClick={() => toggle(true)} aria-label="Hide the host"><Icon name="close" size={12} /></button>
    </div>
  );
}
