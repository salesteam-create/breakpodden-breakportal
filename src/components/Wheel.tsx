// Wheel of fortune in 3D: one segment per entry, so more purchases mean a bigger share.
// The landing segment is decided by the seeded draw; the spin only animates it.
// `rotation` keeps the CSS meaning (degrees, clockwise) so the landing maths and
// the stream view are unchanged. Falls back to the SVG wheel without WebGL.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import WheelSVG from './WheelSVG.tsx';
import { webglOK } from '../three/Puffin.tsx';
import { bezier, createStage, gloss, gold } from '../three/stage.ts';
import { play } from '../lib/sfx.ts';
import { WORKSPACE } from '../lib/workspace.ts';

const TONES = [
  { inner: '#26104f', outer: '#7247f5', ink: '#ffffff' },
  { inner: '#3c6200', outer: '#b6ff3b', ink: '#120a26' },
  { inner: '#07040f', outer: '#2c1d55', ink: '#b6ff3b' },
  { inner: '#7a4d06', outer: '#ffc93c', ink: '#1a1203' },
];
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
}

export default function Wheel(props: Props) {
  const [gl] = useState(webglOK);
  return gl ? <Wheel3D {...props} /> : <WheelSVG {...props} />;
}

function paintFace(canvas: HTMLCanvasElement, entries: string[]) {
  const x = canvas.getContext('2d')!;
  const c = TEX / 2;
  const r = c - 4;
  const n = Math.max(entries.length, 1);
  const seg = (Math.PI * 2) / n;
  x.clearRect(0, 0, TEX, TEX);
  for (let i = 0; i < n; i++) {
    const tone = n % TONES.length === 1 && i === n - 1 ? TONES[1] : TONES[i % TONES.length];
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
    x.strokeStyle = 'rgba(255, 214, 120, .75)';
    x.lineWidth = n > 40 ? 3 : 6;
    x.stroke();
    const name = entries[i] ?? '';
    const arc = seg * r * 0.62;
    const fs = Math.max(22, Math.min(78, arc * 0.62));
    x.save();
    x.translate(c, c);
    x.rotate(i * seg + seg / 2);
    x.translate(0, -r * 0.93);
    x.rotate(Math.PI / 2);
    x.font = `800 ${fs}px Nunito, Manrope, sans-serif`;
    x.textBaseline = 'middle';
    x.fillStyle = tone.ink;
    x.shadowColor = 'rgba(0,0,0,.35)';
    x.shadowBlur = 6;
    x.fillText(name.length > 14 ? `${name.slice(0, 13)}…` : name, 0, 0, r * 0.66);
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
}

function Wheel3D({ entries, rotation, size = 520, instant, spinning, winner = null, duration = 6200 }: Props) {
  const host = useRef<HTMLDivElement>(null);
  type Api = { setEntries: (e: string[]) => void; spinTo: (deg: number, instant: boolean, ms: number) => void; setWinner: (i: number | null) => void };
  const api = useRef<Api | null>(null);

  useEffect(() => {
    const el = host.current!;
    const stage = createStage(el, { fov: 30, bloom: 0.5, threshold: 0.92, exposure: 0.9 });
    const { scene, camera } = stage;
    camera.position.set(0, 0.5, 12.2);
    camera.lookAt(0, 0, 0);

    const key = new THREE.SpotLight(0xfff0d8, 38, 30, 0.5, 0.7, 1.2);
    key.position.set(2.5, 6, 7);
    key.castShadow = true;
    scene.add(key, new THREE.AmbientLight(0x6a4bff, 0.6));
    const rimL = new THREE.PointLight(0xb6ff3b, 18, 12);
    rimL.position.set(-4.5, 1, 2);
    const rimR = new THREE.PointLight(0xff4fa3, 18, 12);
    rimR.position.set(4.5, 2, 2);
    scene.add(rimL, rimR);

    // The whole machine leans back a little, like a showroom wheel.
    const machine = new THREE.Group();
    machine.rotation.x = -0.12;
    machine.position.y = 0.35;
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
      new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.55, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.12, envMapIntensity: 0.35 }),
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
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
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
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.15, R * 0.17, 0.3, 64), gold(0.16));
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.2;
    machine.add(hub);
    const logoCanvas = document.createElement('canvas');
    logoCanvas.width = logoCanvas.height = 256;
    const logoTex = new THREE.CanvasTexture(logoCanvas);
    logoTex.colorSpace = THREE.SRGBColorSpace;
    const hubCap = new THREE.Mesh(new THREE.CircleGeometry(R * 0.125, 64), new THREE.MeshPhysicalMaterial({ map: logoTex, roughness: 0.3, clearcoat: 1 }));
    hubCap.position.z = 0.36;
    machine.add(hubCap);
    const logo = new Image();
    logo.onload = () => {
      const x = logoCanvas.getContext('2d')!;
      const g = x.createRadialGradient(110, 100, 10, 128, 128, 128);
      g.addColorStop(0, '#3a2a7a');
      g.addColorStop(1, '#0d0726');
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
      x.drawImage(logo, 58, 62, 140, 130);
      logoTex.needsUpdate = true;
    };
    logo.src = WORKSPACE.logoMark;

    const pointer = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.62);
    shape.lineTo(-0.3, 0.02);
    shape.absarc(0, 0.06, 0.3, Math.PI, 0, true);
    shape.lineTo(0, -0.62);
    const tip = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4 }), gold(0.15));
    tip.position.set(0, -0.06, -0.07);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), new THREE.MeshPhysicalMaterial({ color: 0xff2d55, emissive: 0x7a0019, emissiveIntensity: 1.2, roughness: 0.05, transmission: 0.2, clearcoat: 1 }));
    gem.position.set(0, 0.06, 0.12);
    // Pivot near the top so the flap swings like a real flapper.
    const flap = new THREE.Group();
    flap.add(tip, gem);
    flap.position.y = -0.1;
    pointer.add(flap);
    pointer.position.set(0, R + 0.42, 0.34);
    machine.add(pointer);

    const standMat = gloss(0x5a2fe0, 0.25);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.6, 48), standMat);
    post.position.set(0, -R - 0.9, -0.35);
    machine.add(post);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.32, 64), standMat);
    base.position.set(0, -R - 1.7, -0.35);
    base.receiveShadow = true;
    machine.add(base);
    const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.05, 12, 96), gold(0.2));
    baseTrim.rotation.x = Math.PI / 2;
    baseTrim.position.set(0, -R - 1.54, -0.35);
    machine.add(baseTrim);

    // Coin burst when a winner lands.
    const coins = new THREE.Group();
    machine.add(coins);
    const coinGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.025, 24);
    const coinMat = gold(0.18);
    let burst: { m: THREE.Mesh; v: THREE.Vector3; s: THREE.Vector3 }[] = [];
    const fireBurst = () => {
      coins.clear();
      burst = Array.from({ length: 36 }, (_, i) => {
        const m = new THREE.Mesh(coinGeo, coinMat);
        m.position.set(0, R + 0.3, 0.5);
        coins.add(m);
        const a = (i / 36) * Math.PI * 2;
        return { m, v: new THREE.Vector3(Math.cos(a) * (2 + (i % 5) * 0.5), 3 + (i % 7) * 0.5, 1 + (i % 3)), s: new THREE.Vector3((i % 4) + 2, (i % 3) + 3, 1) };
      });
    };

    let n = 1;
    let segRad = Math.PI * 2;
    let cur = 0;
    let tween: { from: number; to: number; t0: number; ms: number } | null = null;
    let lastIdx = -1;
    let kick = 0;
    let winIdx: number | null = null;
    let lastTickSound = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    api.current = {
      setEntries: (e) => {
        n = Math.max(e.length, 1);
        segRad = (Math.PI * 2) / n;
        paintFace(canvas, e);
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
        void document.fonts?.load('800 40px Nunito').then(() => { paintFace(canvas, e); faceTex.needsUpdate = true; });
      },
      spinTo: (deg, snap, ms) => {
        if (snap || calm || ms <= 0) { tween = null; cur = deg; return; }
        tween = { from: cur, to: deg, t0: performance.now(), ms };
      },
      setWinner: (i) => {
        if (i !== null && winIdx !== i) fireBurst();
        winIdx = i;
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
      const idx = Math.floor(((((-cur) % 360) + 360) % 360) / (360 / n));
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
      (glow.material as THREE.MeshBasicMaterial).opacity = winIdx !== null && !spinningNow ? 0.28 + Math.sin(t * 5) * 0.14 : 0;
      if (burst.length) {
        burst.forEach((b) => {
          b.v.y -= 9.8 * dt;
          b.m.position.addScaledVector(b.v, dt);
          b.m.rotation.x += b.s.x * dt;
          b.m.rotation.y += b.s.y * dt;
        });
        if (burst[0].m.position.y < -8) { burst = []; coins.clear(); }
      }
      machine.rotation.y = calm ? 0 : Math.sin(t * 0.4) * 0.05;
    });

    return () => { api.current = null; stage.dispose(); };
  }, []);

  useEffect(() => { api.current?.setEntries(entries); }, [entries.join('\u0001')]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api.current?.spinTo(rotation, !!instant, duration); }, [rotation, instant]); // eslint-disable-line react-hooks/exhaustive-deps
  const showWinner = !spinning && winner !== null && winner >= 0 && winner < entries.length;
  useEffect(() => { api.current?.setWinner(showWinner ? winner : null); }, [showWinner, winner]);

  return (
    <div className="wheel-stage wheel3d">
      <div ref={host} className={`wheel3d-canvas${spinning ? ' is-spinning' : ''}`} style={{ width: size, maxWidth: '100%' }} role="img" aria-label={`Prize wheel with ${entries.length} entries`} />
    </div>
  );
}

/** Rotation that lands segment `index` under the top pointer, after several full turns. */
export function landingRotation(current: number, index: number, count: number, jitter: number) {
  const seg = 360 / count;
  const target = -((index + 0.5) * seg + jitter * seg * 0.35);
  const base = current + 360 * 7;
  const delta = (((target - base) % 360) + 360) % 360;
  return base + delta;
}
