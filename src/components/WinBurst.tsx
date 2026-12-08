// Full-screen win moment: the screen dims, light rays turn behind a winner
// card that pops in with a springy bounce, a 3D trophy spins on the card,
// confetti and gold coins burst out and the host cheers and throws money beside it.
// It never blocks the page: clicks pass through, and it clears itself.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { onWin, type Win } from '../lib/win.ts';
import { play } from '../lib/sfx.ts';
import { load } from '../three/Models.tsx';
import Host from '../three/Host.tsx';
import { webglOK } from '../three/gl.ts';
import { PROPS } from '../art.ts';

const HOLD = 6000;

/** Spinning 3D trophy on its own small canvas (the overlay sits above the shared model layer). */
function Trophy() {
  const host = useRef<HTMLDivElement>(null);
  const [gl] = useState(webglOK);
  useEffect(() => {
    const el = host.current;
    if (!el || !gl) return;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = THREE.NeutralToneMapping;
    r.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(r.domElement);
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    const key = new THREE.DirectionalLight(0xfff1d6, 2.6);
    key.position.set(2, 3, 4);
    scene.add(key);
    const cam = new THREE.PerspectiveCamera(26, el.clientWidth / el.clientHeight, 0.1, 20);
    cam.position.set(0, 0.1, 4.9);
    const pivot = new THREE.Group();
    scene.add(pivot);
    let alive = true;
    load('trophy').then((m) => { if (alive) pivot.add(m.clone()); }).catch(() => {});
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const t = (now - t0) / 1000;
      // Spins in fast, then settles into a slow showroom turn.
      pivot.rotation.y = 6.4 * (1 - Math.exp(-t * 2.2)) + t * 0.6;
      const s = t < 0.5 ? 0.3 + (t / 0.5) ** 0.6 * 0.9 : 1.2 - Math.min(0.2, (t - 0.5) * 0.8);
      pivot.scale.setScalar(s);
      pivot.position.y = Math.sin(t * 2.4) * 0.05;
      r.render(scene, cam);
    };
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); pm.dispose(); r.dispose(); r.domElement.remove(); };
  }, [gl]);
  return <div ref={host} className="wb3-trophy">{!gl && <img src={PROPS.trophy} alt="" />}</div>;
}

/** Confetti and coins on a 2D canvas: one burst from the card, then gravity. */
function Confetti({ seed }: { seed: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const x = c.getContext('2d')!;
    const dpr = Math.min(devicePixelRatio, 2);
    const W = innerWidth, H = innerHeight;
    c.width = W * dpr;
    c.height = H * dpr;
    x.scale(dpr, dpr);
    const coin = new Image();
    coin.src = PROPS.coin;
    const cols = ['#ffd84a', '#b6ff3b', '#7c4dff', '#ff4fa3', '#2ea8ff', '#ffffff', '#ff8a2a'];
    type P = { x: number; y: number; vx: number; vy: number; r: number; vr: number; s: number; c: string; coin: boolean; life: number };
    const ps: P[] = [];
    const burst = (n: number, fromX: number, fromY: number, power: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = power * (0.35 + Math.random() * 0.65);
        const isCoin = Math.random() < 0.16;
        ps.push({ x: fromX, y: fromY, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.55, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: isCoin ? 18 + Math.random() * 10 : 6 + Math.random() * 6, c: cols[i % cols.length], coin: isCoin, life: 0 });
      }
    };
    burst(190, W / 2, H * 0.45, Math.min(W, 1200) * 1.15);
    const side = window.setTimeout(() => { burst(70, 0, H * 0.7, 900); burst(70, W, H * 0.7, 900); ps.forEach((p) => { if (p.x <= 1) p.vx = Math.abs(p.vx); if (p.x >= W - 1) p.vx = -Math.abs(p.vx); }); }, 420);
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      x.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.life += dt;
        p.vy += 1500 * dt;
        p.vx *= 1 - 1.6 * dt;
        p.vy *= 1 - (p.coin ? 0.4 : 1.4) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.vr * dt;
        const flip = Math.cos(p.life * (p.coin ? 9 : 7) + p.r);
        x.save();
        x.translate(p.x, p.y);
        if (p.coin) {
          x.scale(Math.max(0.15, Math.abs(flip)), 1);
          if (coin.complete) x.drawImage(coin, -p.s / 2, -p.s / 2, p.s, p.s);
        } else {
          x.rotate(p.r);
          x.scale(1, flip);
          x.fillStyle = p.c;
          x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        }
        x.restore();
      }
      if (ps.some((p) => p.y < H + 40)) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); clearTimeout(side); };
  }, [seed]);
  return <canvas ref={ref} className="wb3-confetti" aria-hidden="true" />;
}

export default function WinBurst() {
  const [win, setWin] = useState<(Win & { id: number }) | null>(null);
  const [leaving, setLeaving] = useState(false);
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => onWin((w) => {
    setLeaving(false);
    setWin({ ...w, id: Date.now() });
    play('coin', { volume: 0.8 });
    window.setTimeout(() => play('coin', { volume: 0.6, rate: 1.2 }), 380);
  }), []);

  useEffect(() => {
    if (!win) return;
    const a = window.setTimeout(() => setLeaving(true), HOLD);
    const b = window.setTimeout(() => setWin(null), HOLD + 450);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setLeaving(true); };
    addEventListener('keydown', key);
    return () => { clearTimeout(a); clearTimeout(b); removeEventListener('keydown', key); };
  }, [win]);

  useEffect(() => { if (leaving) { const t = window.setTimeout(() => setWin(null), 420); return () => clearTimeout(t); } }, [leaving]);

  if (!win) return null;
  return (
    <div className={`wb3 tier-${win.tier ?? 'gold'}${leaving ? ' out' : ''}`} role="status" aria-live="assertive" key={win.id}>
      <div className="wb3-dim" />
      <div className="wb3-rays" />
      <div className="wb3-aura" />
      <div className="wb3-halo" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={`s${i}`} className={`wb3-twinkle t${i}`} />)}
      {!calm && <Confetti seed={win.id} />}
      {/* Big blurred coins drifting at the edges, like a game-show reveal. */}
      {[0, 1, 2, 3, 4, 5].map((i) => <img key={i} className={`wb3-float f${i}`} src={PROPS.coin} alt="" />)}
      <div className="wb3-stage">
        <div className="wb3-card">
          <Trophy />
          <h2 className="wb3-title">You Win!</h2>
          <div className="wb3-plinth"><b className="wb3-name">{win.name}</b></div>
          <span className="wb3-game">{win.game}</span>
          {win.prize && <span className="wb3-prize">{win.prize}</span>}
          {win.note && <span className="wb3-note">{win.note}</span>}
        </div>
        <Host className="wb3-puffin" mood="celebrate" framing="party" money label="The host celebrating the winner" />
      </div>
      <button className="wb3-close" onClick={() => setLeaving(true)}>Close</button>
    </div>
  );
}
