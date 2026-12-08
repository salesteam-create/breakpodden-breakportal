import { useEffect, useRef, useState } from 'react';
import { MONOGRAM_TONES } from '../media.ts';

/**
 * Looping card video. On desktop it plays while the card is hovered or focused and
 * rests on a still frame otherwise. On touch screens the card nearest the middle of
 * the viewport plays, so at most one video runs at a time.
 */
interface Clip { v: HTMLVideoElement; card: Element; still: number }
const clips = new Set<Clip>();
let playing: Clip | null = null;
let queued = false;
let listening = false;

const touch = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: none)').matches;

function rest(c: Clip) {
  c.v.pause();
  if (c.v.readyState >= 1) c.v.currentTime = c.still;
}

function pickCentred() {
  queued = false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  let best: Clip | null = null;
  let bestD = Infinity;
  for (const c of clips) {
    const r = c.card.getBoundingClientRect();
    if (!r.width || r.bottom <= 0 || r.top >= h || r.right <= 0 || r.left >= w) continue;
    const vw = Math.min(r.right, w) - Math.max(r.left, 0);
    const vh = Math.min(r.bottom, h) - Math.max(r.top, 0);
    if (vw < r.width * 0.6 || vh < r.height * 0.6) continue;
    const dx = (r.left + r.width / 2 - w / 2) / w;
    const dy = (r.top + r.height / 2 - h / 2) / h;
    if (Math.abs(dy) > 0.3) continue;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = c; }
  }
  if (best !== playing) {
    if (playing) rest(playing);
    playing = best;
    playing?.v.play().catch(() => {});
  }
}
const schedule = () => {
  if (!queued) { queued = true; requestAnimationFrame(pickCentred); }
};
function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('scroll', schedule, { passive: true, capture: true });
  window.addEventListener('resize', schedule, { passive: true });
}

export function HoverVideo({ src, poster, still }: { src: string; poster: string; still: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const card = v.closest('a, .feat') ?? v;
    const toStill = () => { if (v.paused) v.currentTime = still; };
    v.addEventListener('loadedmetadata', toStill);
    if (v.readyState >= 1) toStill();
    if (touch()) {
      const c: Clip = { v, card, still };
      clips.add(c);
      listen();
      schedule();
      v.addEventListener('loadeddata', schedule);
      return () => {
        clips.delete(c);
        if (playing === c) playing = null;
        v.removeEventListener('loadedmetadata', toStill);
        v.removeEventListener('loadeddata', schedule);
      };
    }
    const stop = () => { v.pause(); v.currentTime = still; };
    const play = () => { v.play().catch(() => {}); };
    card.addEventListener('mouseenter', play);
    card.addEventListener('mouseleave', stop);
    card.addEventListener('focusin', play);
    card.addEventListener('focusout', stop);
    return () => {
      v.removeEventListener('loadedmetadata', toStill);
      card.removeEventListener('mouseenter', play);
      card.removeEventListener('mouseleave', stop);
      card.removeEventListener('focusin', play);
      card.removeEventListener('focusout', stop);
    };
  }, [still]);
  return <video ref={ref} src={src} poster={poster} muted loop playsInline preload="auto" aria-hidden="true" />;
}

/** Number that counts up from zero when it first appears. */
export function CountUp({ value, duration = 1400, format = (n: number) => n.toLocaleString('nb-NO') }: { value: number; duration?: number; format?: (n: number) => string }) {
  const [shown, setShown] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(value); return; }
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, duration]);
  return <>{format(shown)}</>;
}

/**
 * Neutral monogram for a buyer or team. No club crests: none are licensed, and a
 * crest next to a buyer name would suggest a link that does not exist.
 */
export function Monogram({ name, size = 30 }: { name: string; size?: number }) {
  const words = name.replace(/[^\p{L}\p{N} ]+/gu, ' ').trim().split(/\s+/);
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2)).toUpperCase();
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  const [bg, ink] = MONOGRAM_TONES[(h >>> 0) % MONOGRAM_TONES.length];
  return (
    <span className="monogram" style={{ width: size, height: size, fontSize: size * 0.38, background: bg, color: ink }} aria-hidden="true">
      {initials}
    </span>
  );
}

export function AvatarStack({ names, max = 4, label }: { names: string[]; max?: number; label?: string }) {
  const unique = [...new Set(names)];
  return (
    <div className="avatar-stack" aria-label={label ? `${unique.length} ${label}` : `${unique.length} people`}>
      <span className="avs">
        {unique.slice(0, max).map((n) => (
          <span key={n} className="av crest-av" title={n}><Monogram name={n} size={24} /></span>
        ))}
        {unique.length > max && <span className="av more">+{unique.length - max}</span>}
      </span>
      {label && <span className="as-label">{label}</span>}
    </div>
  );
}
