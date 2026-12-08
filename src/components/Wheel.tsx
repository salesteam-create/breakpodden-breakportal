// Wheel of fortune in 3D: one segment per entry, so more purchases mean a bigger share.
// The landing segment is decided by the seeded draw; the spin only animates it.
// `rotation` keeps the CSS meaning (degrees, clockwise) so the landing maths and
// the stream view are unchanged. Falls back to the SVG wheel without WebGL.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import WheelSVG from './WheelSVG.tsx';
import { webglOK } from '../three/gl.ts';
import { bezier, createStage, gloss, gold } from '../three/stage.ts';
import { play } from '../lib/sfx.ts';

// Game-show palette: alternating electric blue and violet, the winning slice turns gold.
const TONES = [
  { inner: '#0b1272', outer: '#2563ff', ink: '#ffffff' },
  { inner: '#2a0680', outer: '#9327ff', ink: '#ffffff' },
];
const ODD = { inner: '#160b7a', outer: '#5a3cff', ink: '#ffffff' };
const GOLD = { inner: '#c24400', outer: '#ffb000', ink: '#3a1200' };
/** Where the pointer sits, in degrees clockwise from the top. */
export const POINTER_DEG = 90;
const EASE = bezier(0.12, 0.62, 0.08, 1);
const R = 2.4;
const BULBS = 32;
const TEX = 2048;

interface Props {
  entries: string[];
  rotation: number;
  size?: number;
  instant?: boolean;
  spinning?: boolean;
  /** Index (in `entries`) of the segment to highlight once the wheel has stopped. */
  winner?: number | null;
  /** Spin duration in ms. */
  duration?: number;
  /** Fill the parent's width in a wide frame instead of a square. */
  fill?: boolean;
}

export default function Wheel(props: Props) {
  const [gl] = useState(webglOK);
  return gl ? <Wheel3D {...props} /> : <WheelSVG {...props} />;
}

function paintFace(canvas: HTMLCanvasElement, entries: string[], win: number | null = null) {
  const x = canvas.getContext('2d')!;
  const c = TEX / 2;
  const r = c - 4;
  const n = Math.max(entries.length, 1);
  const seg = (Math.PI * 2) / n;
  x.clearRect(0, 0, TEX, TEX);
  for (let i = 0; i < n; i++) {
    const tone = i === win ? GOLD : n % 2 === 1 && i === n - 1 ? ODD : TONES[i % 2];
    // Canvas angles run clockwise from +x; the wheel's run clockwise from the top.
    const a0 = i * seg - Math.PI / 2;
    const g = x.createRadialGradient(c, c, r * 0.12, c, c, r);
    g.addColorStop(0, tone.inner);
    g.addColorStop(1, tone.outer);
    x.beginPath();
    x.moveTo(c, c);
    x.arc(c, c, r, a0, a0 + seg);
    x.closePath();
    x.fillStyle = g;
    x.fill();
    x.strokeStyle = 'rgba(170, 220, 255, .6)';
    x.lineWidth = n > 40 ? 3 : 6;
    x.stroke();
    const name = entries[i] ?? '';
    const arc = seg * r * 0.62;
    const fs = Math.max(22, Math.min(78, arc * 0.62));
    x.save();
    x.translate(c, c);
    // x-axis points outward along the slice, so the name at the right-hand pointer reads left to right.
    x.rotate(i * seg + seg / 2 - Math.PI / 2);
    x.font = `800 ${fs}px Rubik, Nunito, sans-serif`;
    x.textBaseline = 'middle';
    x.textAlign = 'right';
    x.fillStyle = tone.ink;
    x.shadowColor = i === win ? 'rgba(255,240,200,.6)' : 'rgba(0,0,20,.55)';
    x.shadowBlur = 6;
    x.fillText(name.length > 14 ? `${name.slice(0, 13)}…` : name, r * 0.92, 0, r * 0.66);
    x.restore();
  }
  // Soft inner shading for depth.
  const sh = x.createRadialGradient(c, c, r * 0.2, c, c, r);
  sh.addColorStop(0, 'rgba(255,255,255,.12)');
  sh.addColorStop(0.7, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,.35)');
  x.fillStyle = sh;
  x.beginPath();
  x.arc(c, c, r, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = 'rgba(140, 210, 255, .9)';
  x.lineWidth = 10;
  x.beginPath();
  x.arc(c, c, r - 6, 0, Math.PI * 2);
  x.stroke();
}

/** Deep blue game-show backdrop with soft spotlight beams. */
function backdrop(aspect = 1) {
  const H = 512, W = Math.round(H * Math.max(0.5, Math.min(3, aspect)));
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d')!;
  const cx0 = W / 2;
  const g = x.createRadialGradient(cx0, 230, 20, cx0, 256, Math.max(380, W * 0.62));
  g.addColorStop(0, '#3a3df0');
  g.addColorStop(0.45, '#1a1f9a');
  g.addColorStop(1, '#070a3a');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'lighter';
  // Stage spotlights fanning down from the rig, more of them on a wide frame.
  const n = W > 900 ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const u = n === 2 ? (i ? 0.82 : 0.18) : [0.08, 0.3, 0.7, 0.92][i];
    const cx = W * u, a = u < 0.5 ? 0.5 : -0.5;
    const b = x.createLinearGradient(cx, 0, cx0, 420);
    b.addColorStop(0, 'rgba(120,170,255,.22)');
    b.addColorStop(1, 'rgba(120,170,255,0)');
    x.fillStyle = b;
    x.beginPath();
    x.moveTo(cx - 18, -10);
    x.lineTo(cx + 18, -10);
    x.lineTo(cx0 + (cx - cx0) * 0.35 + a * 40 + 90, H);
    x.lineTo(cx0 + (cx - cx0) * 0.35 + a * 40 - 90, H);
    x.fill();
  }
  // Soft floor glow under the machine.
  x.globalCompositeOperation = 'source-over';
  const f = x.createRadialGradient(cx0, H * 1.05, 10, cx0, H * 1.05, W * 0.5);
  f.addColorStop(0, 'rgba(176,92,255,.35)');
  f.addColorStop(1, 'rgba(176,92,255,0)');
  x.fillStyle = f; x.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Wheel3D({ entries, rotation, size = 520, instant, spinning, winner = null, duration = 6200, fill = false }: Props) {
  const host = useRef<HTMLDivElement>(null);
  type Api = { setEntries: (e: string[]) => void; spinTo: (deg: number, instant: boolean, ms: number) => void; setWinner: (i: number | null) => void };
  const api = useRef<Api | null>(null);

  useEffect(() => {
    const el = host.current!;
    let bg = backdrop();
    let bgAspect = 1;
    // Narrow frames back the camera off so the whole wheel stays in shot.
    let CAM_Z = 13.2;
    const stage = createStage(el, {
      fov: 30, bloom: 0.55, threshold: 0.9, exposure: 0.95, keepBackground: true,
      onResize: (w, h) => {
        const a = w / Math.max(1, h);
        CAM_Z = (fill ? 12.5 : 13.2) / Math.min(1, a);
        if (Math.abs(a - bgAspect) > 0.05) { bg.dispose(); bg = backdrop(a); bgAspect = a; stage.scene.background = bg; }
      },
    });
    const { scene, camera } = stage;
    scene.background = bg;
    camera.position.set(0, 0, CAM_Z);
    camera.lookAt(0, 0, 0);

    const key = new THREE.SpotLight(0xfff0d8, 38, 30, 0.5, 0.7, 1.2);
    key.position.set(2.5, 6, 7);
    key.castShadow = true;
    scene.add(key, new THREE.AmbientLight(0x6a4bff, 0.6));
    const rimL = new THREE.PointLight(0x4fa3ff, 18, 12);
    rimL.position.set(-4.5, 1, 2);
    const rimR = new THREE.PointLight(0xb04dff, 18, 12);
    rimR.position.set(4.5, 2, 2);
    scene.add(rimL, rimR);

    // The whole machine leans back a little, like a showroom wheel.
    const machine = new THREE.Group();
    machine.rotation.x = -0.06;
    scene.add(machine);

    // Spinning part: face, pegs and the winner glow.
    const spin = new THREE.Group();
    machine.add(spin);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = TEX;
    const faceTex = new THREE.CanvasTexture(canvas);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    faceTex.anisotropy = 8;
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(R, 128),
      new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.6, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.15, envMapIntensity: 0.15 }),
    );
    face.position.z = 0.09;
    spin.add(face);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.18, 128, 1, true), gloss(0x2a1266, 0.4));
    body.rotation.x = Math.PI / 2;
    spin.add(body);
    const pegs = new THREE.Group();
    spin.add(pegs);
    const pegGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.22, 12);
    const pegMat = gold(0.18);
    const glow = new THREE.Mesh(
      new THREE.RingGeometry(R * 0.2, R * 0.995, 48, 1, 0, 1),
      new THREE.MeshBasicMaterial({ color: 0xff9a1f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    glow.position.z = 0.1;
    spin.add(glow);

    // Static parts: gold rim with bulbs, hub, pointer and stand.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.13, 0.17, 32, 180), gold(0.2));
    machine.add(rim);
    const rimBack = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.3, R + 0.3, 0.3, 96), gloss(0x1a0b40, 0.5));
    rimBack.rotation.x = Math.PI / 2;
    rimBack.position.z = -0.18;
    machine.add(rimBack);
    // Outer navy console ring with a neon edge and chase ticks, like a game-show wheel.
    const OUT = R + 0.88;
    const console_ = new THREE.Mesh(new THREE.CylinderGeometry(OUT, OUT + 0.05, 0.36, 128), gloss(0x0c1258, 0.35));
    console_.rotation.x = Math.PI / 2;
    console_.position.z = -0.36;
    machine.add(console_);
    const neon = new THREE.Mesh(new THREE.TorusGeometry(OUT, 0.045, 12, 200), new THREE.MeshStandardMaterial({ color: 0x9fd0ff, emissive: 0x3d8bff, emissiveIntensity: 2.4 }));
    neon.position.z = -0.17;
    machine.add(neon);
    const neonIn = new THREE.Mesh(new THREE.TorusGeometry(R + 0.36, 0.025, 10, 200), new THREE.MeshStandardMaterial({ color: 0xc9a2ff, emissive: 0x8a4dff, emissiveIntensity: 1.8 }));
    neonIn.position.z = -0.02;
    machine.add(neonIn);
    const TICKS = 60;
    const tickGeo = new THREE.BoxGeometry(0.2, 0.06, 0.04);
    const ticks: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < TICKS; i++) {
      const a = (i / TICKS) * Math.PI * 2;
      const m = new THREE.MeshStandardMaterial({ color: 0x2a3bb0, emissive: 0x3d6bff, emissiveIntensity: 0.4 });
      ticks.push(m);
      const tk = new THREE.Mesh(tickGeo, m);
      tk.position.set(Math.cos(a) * (R + 0.62), Math.sin(a) * (R + 0.62), -0.16);
      tk.rotation.z = a;
      machine.add(tk);
    }
    const bulbGeo = new THREE.SphereGeometry(0.075, 16, 12);
    const bulbs: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < BULBS; i++) {
      const a = (i / BULBS) * Math.PI * 2;
      const m = new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffc23a, emissiveIntensity: 2 });
      bulbs.push(m);
      const b = new THREE.Mesh(bulbGeo, m);
      b.position.set(Math.sin(a) * (R + 0.13), Math.cos(a) * (R + 0.13), 0.16);
      machine.add(b);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.17, R * 0.19, 0.3, 64), gloss(0xff7a10, 0.25));
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.2;
    machine.add(hub);
    const logoCanvas = document.createElement('canvas');
    logoCanvas.width = logoCanvas.height = 256;
    const logoTex = new THREE.CanvasTexture(logoCanvas);
    logoTex.colorSpace = THREE.SRGBColorSpace;
    const hubCap = new THREE.Mesh(new THREE.CircleGeometry(R * 0.155, 64), new THREE.MeshPhysicalMaterial({ map: logoTex, roughness: 0.3, clearcoat: 1, emissive: 0xff7a10, emissiveIntensity: 0.15 }));
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(R * 0.19, 0.04, 12, 96), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffa21f, emissiveIntensity: 2.2 }));
    hubRing.position.z = 0.33;
    machine.add(hubRing);
    hubCap.position.z = 0.36;
    machine.add(hubCap);
    const paintHub = () => {
      const x = logoCanvas.getContext('2d')!;
      const g = x.createRadialGradient(100, 90, 10, 128, 128, 128);
      g.addColorStop(0, '#ffd36b');
      g.addColorStop(0.55, '#ff8a1a');
      g.addColorStop(1, '#d44a00');
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
      x.fillStyle = '#ffffff';
      x.shadowColor = 'rgba(120,30,0,.7)';
      x.shadowOffsetY = 4;
      x.shadowBlur = 4;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = 'italic 800 66px Rubik, sans-serif';
      x.fillText('SPIN', 128, 98);
      x.fillText('WIN', 128, 160);
      logoTex.needsUpdate = true;
    };
    paintHub();
    void document.fonts?.load('italic 800 66px Rubik').then(paintHub);

    const pointer = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.62);
    shape.lineTo(-0.3, 0.02);
    shape.absarc(0, 0.06, 0.3, Math.PI, 0, true);
    shape.lineTo(0, -0.62);
    const tip = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4 }), new THREE.MeshPhysicalMaterial({ color: 0xff3324, emissive: 0xb01400, emissiveIntensity: 0.45, roughness: 0.25, clearcoat: 1 }));
    tip.position.set(0, -0.06, -0.07);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xfff4d0, emissive: 0xffc23a, emissiveIntensity: 1.6, roughness: 0.05, clearcoat: 1 }));
    gem.position.set(0, 0.06, 0.12);
    // Pivot near the top so the flap swings like a real flapper.
    const flap = new THREE.Group();
    flap.add(tip, gem);
    flap.position.y = -0.1;
    pointer.add(flap);
    pointer.position.set(R + 0.46, 0, 0.34);
    pointer.rotation.z = -Math.PI / 2;
    machine.add(pointer);


    // Coin burst when a winner lands.
    const coins = new THREE.Group();
    machine.add(coins);
    const coinGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.025, 24);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc53d, metalness: 0.85, roughness: 0.25, emissive: 0x8a5200, emissiveIntensity: 0.5 });
    let burst: { m: THREE.Mesh; v: THREE.Vector3; s: THREE.Vector3 }[] = [];
    const fireBurst = () => {
      coins.clear();
      burst = Array.from({ length: 36 }, (_, i) => {
        const m = new THREE.Mesh(coinGeo, coinMat);
        m.position.set(R + 0.3, 0, 0.5);
        coins.add(m);
        const a = (i / 36) * Math.PI * 2;
        return { m, v: new THREE.Vector3(Math.cos(a) * (2 + (i % 5) * 0.5) - 1, 3 + (i % 7) * 0.5, 1 + (i % 3)), s: new THREE.Vector3((i % 4) + 2, (i % 3) + 3, 1) };
      });
    };

    let n = 1;
    let segRad = Math.PI * 2;
    let cur = 0;
    let tween: { from: number; to: number; t0: number; ms: number } | null = null;
    let lastIdx = -1;
    let kick = 0;
    let winIdx: number | null = null;
    let names: string[] = [];
    let pop = 0;
    let push = 0;
    let lastTickSound = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    api.current = {
      setEntries: (e) => {
        names = e;
        n = Math.max(e.length, 1);
        segRad = (Math.PI * 2) / n;
        paintFace(canvas, e, winIdx);
        faceTex.needsUpdate = true;
        pegs.clear();
        if (n > 1 && n <= 90) {
          for (let i = 0; i < n; i++) {
            const a = i * segRad;
            const p = new THREE.Mesh(pegGeo, pegMat);
            p.rotation.x = Math.PI / 2;
            p.position.set(Math.sin(a) * R * 0.965, Math.cos(a) * R * 0.965, 0.18);
            pegs.add(p);
          }
        }
        void document.fonts?.load('800 40px Rubik').then(() => { paintFace(canvas, names, winIdx); faceTex.needsUpdate = true; });
      },
      spinTo: (deg, snap, ms) => {
        if (snap || calm || ms <= 0) { tween = null; cur = deg; return; }
        tween = { from: cur, to: deg, t0: performance.now(), ms };
      },
      setWinner: (i) => {
        if (i !== null && winIdx !== i) { fireBurst(); pop = 1; }
        if (winIdx !== i) { winIdx = i; paintFace(canvas, names, i); faceTex.needsUpdate = true; }
        if (i === null) return;
        // Ring sectors run counter-clockwise from +x; segments run clockwise from the top.
        glow.geometry.dispose();
        glow.geometry = new THREE.RingGeometry(R * 0.2, R * 0.995, 48, 1, Math.PI / 2 - (i + 1) * segRad, segRad);
      },
    };

    stage.onFrame((t, dt) => {
      if (tween) {
        const u = Math.min(1, (performance.now() - tween.t0) / tween.ms);
        cur = tween.from + (tween.to - tween.from) * EASE(u);
        if (u >= 1) tween = null;
      }
      spin.rotation.z = (-cur * Math.PI) / 180;
      const idx = Math.floor(((((POINTER_DEG - cur) % 360) + 360) % 360) / (360 / n));
      if (idx !== lastIdx && lastIdx !== -1 && tween) {
        kick = 1;
        const now = performance.now();
        if (now - lastTickSound > 45) { play('tick', { rate: 0.9 + Math.random() * 0.2 }); lastTickSound = now; }
      }
      lastIdx = idx;
      kick = Math.max(0, kick - dt * 7);
      flap.rotation.z = -kick * 0.45;
      const spinningNow = !!tween;
      bulbs.forEach((m, i) => {
        const on = spinningNow ? Math.sin(t * 18 + i * 0.8) > 0 : (Math.floor(t * 2) + i) % 2 === 0;
        m.emissiveIntensity = calm ? 1.4 : on ? 2.6 : 0.35;
      });
      (glow.material as THREE.MeshBasicMaterial).opacity = winIdx !== null && !spinningNow ? 0.14 + Math.sin(t * 5) * 0.1 : 0;
      if (burst.length) {
        burst.forEach((b) => {
          b.v.y -= 9.8 * dt;
          b.m.position.addScaledVector(b.v, dt);
          b.m.rotation.x += b.s.x * dt;
          b.m.rotation.y += b.s.y * dt;
        });
        if (burst[0].m.position.y < -8) { burst = []; coins.clear(); }
      }
      // Camera pushes in while it spins and eases back as it settles; the wheel pops on a win.
      let want = 0;
      if (tween && !calm) { const u = Math.min(1, (performance.now() - tween.t0) / tween.ms); want = Math.sin(Math.min(1, u * 1.25) * Math.PI) ** 0.7; }
      push += (want - push) * Math.min(1, dt * 3);
      pop = Math.max(0, pop - dt * 1.6);
      const bump = calm ? 0 : Math.sin((1 - pop) * Math.PI * 3) * pop * 0.06;
      camera.position.set(push * 0.9, -push * 0.3, CAM_Z - push * 2.6);
      camera.lookAt(push * 0.9, 0, 0);
      machine.scale.setScalar(1 + bump);
      ticks.forEach((m, i) => {
        const chase = spinningNow ? (Math.sin(t * 22 - i * 0.6) > 0.3 ? 2.4 : 0.3) : winIdx !== null ? 1.2 + Math.sin(t * 6 + i) * 0.9 : 0.45 + Math.sin(t * 1.5 + i * 0.3) * 0.15;
        m.emissiveIntensity = calm ? 0.6 : chase;
      });
      machine.rotation.y = calm ? 0 : Math.sin(t * 0.4) * 0.05;
    });

    return () => { api.current = null; bg.dispose(); stage.dispose(); };
  }, []);

  useEffect(() => { api.current?.setEntries(entries); }, [entries.join('\u0001')]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api.current?.spinTo(rotation, !!instant, duration); }, [rotation, instant]); // eslint-disable-line react-hooks/exhaustive-deps
  const showWinner = !spinning && winner !== null && winner >= 0 && winner < entries.length;
  useEffect(() => { api.current?.setWinner(showWinner ? winner : null); }, [showWinner, winner]);

  return (
    <div className={`wheel-stage wheel3d${fill ? ' is-fill' : ''}`}>
      <div ref={host} className={`wheel3d-canvas${spinning ? ' is-spinning' : ''}`} style={fill ? undefined : { width: size, maxWidth: '100%' }} role="img" aria-label={`Prize wheel with ${entries.length} entries`} />
    </div>
  );
}

/** Rotation that lands segment `index` under the pointer (on the right), after several full turns. */
export function landingRotation(current: number, index: number, count: number, jitter: number) {
  const seg = 360 / count;
  const target = POINTER_DEG - ((index + 0.5) * seg + jitter * seg * 0.35);
  const base = current + 360 * 7;
  const delta = (((target - base) % 360) + 360) % 360;
  return base + delta;
}
