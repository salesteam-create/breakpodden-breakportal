// The host as pre-rendered animation: a coin flip and a card flourish, cut out
// on a transparent background. He rests on the clip's start pose and performs
// every few seconds, on click, or when the shared mood calls for it.
// Chrome, Edge and Firefox get VP9 video with alpha; Safari and iOS (no alpha
// video) get the same clips as animated WebP. Reduced motion shows the still.

import { useEffect, useRef, useState } from 'react';
import { onMood } from '../lib/mood.ts';

export type HostMove = 'coin' | 'cards';
const MOVES: HostMove[] = ['coin', 'cards'];
const CLIP_MS = 5040;
const src = (m: HostMove, ext: string) => `./host/${m}.${ext}`;

const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
const NO_ALPHA_VIDEO =
  /iP(hone|ad|od)/.test(ua) ||
  /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(ua) ||
  (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

interface Props {
  className?: string;
  label?: string;
  onClick?: () => void;
  /** Move to show first and to rest on. */
  start?: HostMove;
  /** Perform on mount (e.g. the win screen). */
  perform?: boolean;
  /** Pause between moves, in ms. 0 turns the automatic moves off. */
  every?: number;
  /** Soft fade at the bottom where the figure is cut by its frame. */
  fade?: boolean;
}

export default function HostClip({ className = '', label, onClick, start = 'coin', perform = false, every = 7000, fade = true }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const vids = useRef<Partial<Record<HostMove, HTMLVideoElement | null>>>({});
  const [move, setMove] = useState<HostMove>(start);
  const [run, setRun] = useState(0); // bumps on every performance (restarts the WebP)
  const [playing, setPlaying] = useState(false);
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const busy = useRef(false);
  const last = useRef<HostMove>(start);

  const play = (m?: HostMove) => {
    if (calm || busy.current) return;
    const next = m ?? (last.current === 'coin' ? 'cards' : 'coin');
    last.current = next;
    busy.current = true;
    setMove(next);
    setRun((r) => r + 1);
    setPlaying(true);
    if (!NO_ALPHA_VIDEO) {
      const v = vids.current[next];
      if (v) { v.currentTime = 0; v.play().catch(() => { busy.current = false; setPlaying(false); }); }
    }
    window.setTimeout(() => { busy.current = false; setPlaying(false); }, CLIP_MS + 80);
  };

  // Automatic moves, only while on screen and the tab is visible.
  useEffect(() => {
    if (calm || !every) return;
    let seen = true;
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    if (root.current) io.observe(root.current);
    let t = 0;
    const tick = () => {
      if (seen && !document.hidden) play();
      t = window.setTimeout(tick, every + CLIP_MS + Math.random() * 2500);
    };
    t = window.setTimeout(tick, perform ? 700 : 1800 + Math.random() * 2500);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [every]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (perform && !every) { const t = window.setTimeout(() => play(start), 500); return () => clearTimeout(t); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Big moments in the games: show off.
  useEffect(() => onMood((e) => { if (e.mood === 'celebrate') play('coin'); }), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={root}
      className={`hc ${fade ? 'hc-fade' : ''} ${playing ? 'is-playing' : ''} ${className}`}
      role={onClick ? 'button' : 'img'}
      aria-label={label ?? 'The Break Portal host'}
      tabIndex={onClick ? 0 : undefined}
      onClick={() => { play(); onClick?.(); }}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(); onClick(); } } : undefined}
    >
      <div className="hc-body">
        {MOVES.map((m) =>
          NO_ALPHA_VIDEO || calm ? (
            <img
              key={m === move && playing ? `${m}-${run}` : m}
              className={`hc-layer hc-${m}${m === move ? ' on' : ''}`}
              src={m === move && playing ? src(m, 'webp') : src(m, 'still.webp')}
              alt=""
              draggable={false}
            />
          ) : (
            <video
              key={m}
              ref={(el) => { vids.current[m] = el; }}
              className={`hc-layer hc-${m}${m === move ? ' on' : ''}`}
              src={src(m, 'webm')}
              poster={src(m, 'still.webp')}
              muted
              playsInline
              preload="auto"
              disablePictureInPicture
            />
          ),
        )}
      </div>
    </div>
  );
}
