// The puffin mascot: a rigged 3D model posed procedurally (no baked clips),
// so it can breathe, follow the cursor and react to the draw as it happens.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import puffinUrl from '../assets/puffin.glb?url';
import { currentMood, onMood, type Mood } from '../lib/mood.ts';

let source: Promise<THREE.Object3D> | null = null;
const loadPuffin = () => (source ??= new GLTFLoader().loadAsync(puffinUrl).then((g) => g.scene));

export function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

interface Props {
  className?: string;
  /** Fixed mood; otherwise the puffin follows the shared mood. */
  mood?: Mood;
  /** Camera framing: full body, a closer bust, or 'party' (pulled back, room to jump and throw). */
  framing?: 'full' | 'bust' | 'party';
  /** While celebrating, throw coins and banknotes at the top of each jump. */
  money?: boolean;
  /** Turn the body slightly towards the left or right of the screen. */
  face?: number;
  label?: string;
  onClick?: () => void;
}

export default function Puffin({ className = '', mood, framing = 'full', money = false, face = 0, label = 'Puffin, the Break Portal mascot', onClick }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const moodRef = useRef<{ mood: Mood; since: number; until: number }>({ mood: mood ?? 'idle', since: 0, until: 0 });
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const setLocal = (m: Mood, hold: number) => {
    const now = performance.now();
    moodRef.current = { mood: m, since: now / 1000, until: hold ? now + hold : 0 };
  };

  useEffect(() => {
    if (mood) { setLocal(mood, 0); return; }
    const c = currentMood();
    setLocal(c.mood, c.hold);
    return onMood((e) => setLocal(e.mood, e.hold));
  }, [mood]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!webglOK()) { setFailed(true); return; }
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    // Neutral tone mapping keeps the violet hoodie violet (ACES pushes it to pink).
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new THREE.DirectionalLight(0xfff1e0, 2.1);
    key.position.set(2, 4, 3);
    const rim = new THREE.DirectionalLight(0xb6ff3b, 1.6);
    rim.position.set(-3, 2, -2.5);
    const fill = new THREE.DirectionalLight(0x9d7bff, 1.4);
    fill.position.set(3, 1, -2);
    scene.add(key, rim, fill);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 48),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.002;
    scene.add(shadow);

    const cam = new THREE.PerspectiveCamera(framing === 'bust' ? 26 : 30, 1, 0.05, 50);
    const target = new THREE.Vector3(0, framing === 'bust' ? 1.12 : framing === 'party' ? 1.97 : 0.82, 0);
    if (framing === 'party') cam.position.set(0, 2.25, 8.6);
    else cam.position.set(0, framing === 'bust' ? 1.25 : 1.05, framing === 'bust' ? 3.2 : 4.3);
    cam.lookAt(target);

    // Money the puffin throws when it celebrates: a small pool of gold coins and kr notes.
    const cash: { o: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; t: number; note: boolean }[] = [];
    let cashGeo: THREE.BufferGeometry[] = [];
    let cashMat: THREE.Material[] = [];
    if (money) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const g = c.getContext('2d')!;
      const grad = g.createLinearGradient(0, 0, 256, 128);
      grad.addColorStop(0, '#3fbf6e'); grad.addColorStop(1, '#1f8a49');
      g.fillStyle = grad; g.fillRect(0, 0, 256, 128);
      g.strokeStyle = '#c9f7d6'; g.lineWidth = 6; g.strokeRect(10, 10, 236, 108);
      g.beginPath(); g.arc(128, 64, 30, 0, Math.PI * 2); g.fillStyle = '#9be8b4'; g.fill();
      g.fillStyle = '#0f5a2c'; g.font = '800 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('kr', 128, 66);
      g.font = '800 26px sans-serif'; g.fillStyle = '#e9fff0'; g.fillText('100', 44, 36); g.fillText('100', 212, 94);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      cashGeo = [new THREE.CylinderGeometry(0.1, 0.1, 0.025, 24), new THREE.PlaneGeometry(0.34, 0.17)];
      cashMat = [
        new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 1, roughness: 0.28 }),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide }),
      ];
    }
    const HAND = new THREE.Vector3();
    const throwCash = (hand: string, side: number) => {
      const b = B[hand];
      if (!b || !cashGeo.length) return;
      b.getWorldPosition(HAND);
      for (let i = 0; i < 9; i++) {
        const note = i % 3 === 0;
        let item = cash.find((c) => c.t <= 0 && c.note === note);
        if (!item) {
          if (cash.length > 80) continue;
          item = { o: new THREE.Mesh(cashGeo[note ? 1 : 0], cashMat[note ? 1 : 0]), v: new THREE.Vector3(), w: new THREE.Vector3(), t: 0, note };
          scene.add(item.o);
          cash.push(item);
        }
        item.o.visible = true;
        item.o.position.copy(HAND);
        item.o.scale.setScalar(1);
        item.o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        item.v.set(side * (0.5 + Math.random() * 1.4), 2.4 + Math.random() * 1.6, 0.3 + Math.random() * 0.9);
        item.w.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14);
        item.t = 2.4;
      }
    };
    let lastThrow = -1;
    let lastT = 0;

    const seed = Math.random() * 6;
    const B: Record<string, THREE.Bone> = {};
    const base: Record<string, THREE.Quaternion> = {};
    let model: THREE.Object3D | null = null;
    let alive = true;
    loadPuffin()
      .then((src) => {
        if (!alive) return;
        model = SkeletonUtils.clone(src);
        model.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.frustumCulled = false;
          if ((o as THREE.Bone).isBone) { B[o.name] = o as THREE.Bone; base[o.name] = o.quaternion.clone(); }
        });
        // The rig is 1.7 m tall with its feet at y = 0.
        model.scale.setScalar(1.6 / 1.7);
        model.rotation.y = face;
        scene.add(model);
        setReady(true);
      })
      .catch(() => setFailed(true));

    const E = new THREE.Euler();
    const Q = new THREE.Quaternion();
    const pose = (n: string, x: number, y: number, z: number) => {
      const b = B[n];
      if (!b) return;
      E.set(x, y, z);
      Q.setFromEuler(E);
      b.quaternion.copy(base[n]).multiply(Q);
    };
    const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mouse.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
      mouse.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.3)) / (innerHeight / 2)));
    };
    window.addEventListener('pointermove', onMove);

    let visible = true;
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(el);

    let raf = 0;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const pr = renderer.getPixelRatio();
      if (renderer.domElement.width !== Math.floor(w * pr) || renderer.domElement.height !== Math.floor(h * pr)) {
        renderer.setSize(w, h, false);
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
      }
      const s = t / 1000;
      const m = moodRef.current;
      if (m.until && t > m.until) { m.mood = 'idle'; m.until = 0; m.since = s; }
      const k = s - m.since;
      mouse.sx += (mouse.x - mouse.sx) * 0.08;
      mouse.sy += (mouse.y - mouse.sy) * 0.08;
      const br = calm ? 0 : Math.sin(s * 2.2);
      const hy = Math.max(-0.6, Math.min(0.6, mouse.sx * 0.7)) - face * 0.6;
      const hx = Math.max(-0.3, Math.min(0.3, mouse.sy * 0.3));
      let hips = 0, spine = br * 0.025, armL = 0, armR = 0, foreR = 0, foreL = 0, tilt = 0, shake = 0, lean = 0;
      let mood: string = calm && m.mood !== 'idle' && m.mood !== 'celebrate' ? 'calm' : m.mood;
      let kk = k;
      // When idle, the puffin fidgets: every few seconds it waves, looks around, hops or flaps.
      let sway = 0;
      if (mood === 'idle' && !calm) {
        sway = Math.sin(s * 0.7 + seed) * 0.14;
        const period = 6.5;
        const c = (s + seed * 3) % period;
        if (c < 1.8) {
          const act = Math.floor((s + seed * 3) / period) % 4;
          kk = c;
          mood = ['wave', 'look', 'hop', 'flap'][act];
        }
      }
      if (mood === 'calm') { armL = 0.9; armR = -0.9; }
      if (mood === 'look') { const q = Math.sin(Math.min(1, kk / 1.8) * Math.PI); tilt = Math.sin(kk * 3.4) * 0.25 * q; lean = -0.05 * q; }
      if (mood === 'flap') { const q = Math.sin(Math.min(1, kk / 1.8) * Math.PI); const f = Math.abs(Math.sin(kk * 14)) * q; armL = 1.1 * f; armR = -1.1 * f; hips = f * 0.05; }
      if (mood === 'wave') { const k = kk; const q = Math.min(1, k * 3) * (m.mood === 'idle' ? Math.sin(Math.min(1, k / 1.8) * Math.PI) : 1); armR = -1.25 * q; foreR = -0.6 * q + Math.sin(k * 10) * 0.35 * q; tilt = -0.12 * q; }
      if (mood === 'hop') { const k = kk; const p = (k % 1.1) / 1.1, j = Math.sin(Math.min(p / 0.55, 1) * Math.PI); hips = j * 0.28; armL = -0.5 * j; armR = 0.5 * j; lean = -0.1 * Math.sin(p * Math.PI * 2); }
      if (mood === 'nervous') { shake = Math.sin(s * 28) * 0.03; armL = -0.45; armR = 0.45; foreL = 0.9; foreR = -0.9; lean = 0.14; tilt = Math.sin(s * 3) * 0.1; }
      let knee = 0, armXL = 0, armXR = 0, handL = 0, handR = 0, squash = 1, spin = 0;
      if (mood === 'celebrate') {
        // Jump loop: crouch, launch with a stretch, airborne with arms pumping, land with a squash.
        // At the top of every jump one hand flings money; every third jump is a full spin.
        const T = calm ? 1.25 : 0.95;
        const n = Math.floor(k / T), p = (k % T) / T;
        const cr = p < 0.2 ? Math.cos((p / 0.2) * Math.PI / 2) : p > 0.84 ? Math.sin(((p - 0.84) / 0.16) * Math.PI / 2) : 0;
        const a = (p - 0.2) / 0.64;
        const air = p >= 0.2 && p <= 0.84 ? 4 * a * (1 - a) : 0;
        const H = calm ? 0.16 : 0.55;
        hips = air * H - cr * 0.09;
        squash = 1 - cr * 0.12 + (p > 0.16 && p < 0.42 ? Math.sin(((p - 0.16) / 0.26) * Math.PI) * 0.09 : 0);
        knee = cr + air * 0.4;
        const up = 1 - cr * 0.85;
        const pump = Math.sin(k * 17) * 0.28 * air;
        armL = -0.25 * cr + up * 2.15 + pump;
        armR = 0.25 * cr - up * 2.15 + pump;
        foreL = -0.45 * up + Math.sin(k * 19) * 0.35 * air;
        foreR = 0.45 * up - Math.sin(k * 19 + 1) * 0.35 * air;
        handL = Math.sin(k * 23) * 0.6 * up;
        handR = Math.sin(k * 23 + 2) * 0.6 * up;
        // The throwing arm whips forward around the top of the jump.
        const left = n % 2 === 0;
        const th = p > 0.38 && p < 0.7 ? Math.sin(((p - 0.38) / 0.32) * Math.PI) : 0;
        if (left) { armXL = th * 1.3; armL -= th * 0.9; } else { armXR = th * 1.3; armR += th * 0.9; }
        if (money && p > 0.5 && lastThrow !== n) { lastThrow = n; throwCash(left ? 'LeftHand' : 'RightHand', left ? 1 : -1); }
        if (!calm && n % 3 === 2 && air > 0) { const e = a < 0 ? 0 : a > 1 ? 1 : a; spin = (e * e * (3 - 2 * e)) * Math.PI * 2; }
        tilt = Math.sin(k * 7) * 0.14;
        lean = -0.12 * air + 0.16 * cr;
      }
      if (model) {
        model.position.y = hips;
        model.rotation.z = shake;
        model.rotation.y = face + sway + spin;
        model.scale.set(1.6 / 1.7 * (2 - squash), 1.6 / 1.7 * squash, 1.6 / 1.7 * (2 - squash));
        pose('Spine', lean + spine, 0, 0);
        pose('Spine01', spine, 0, 0);
        pose('Head', hx, hy, tilt);
        pose('neck', hx * 0.4, hy * 0.4, 0);
        pose('LeftArm', armXL, 0, armL);
        pose('RightArm', armXR, 0, armR);
        pose('LeftForeArm', 0, 0, foreL);
        pose('RightForeArm', 0, 0, foreR);
        pose('LeftHand', 0, 0, handL);
        pose('RightHand', 0, 0, handR);
        pose('LeftUpLeg', knee * 0.55, 0, 0);
        pose('RightUpLeg', knee * 0.55, 0, 0);
        pose('LeftLeg', knee * 0.95, 0, 0);
        pose('RightLeg', knee * 0.95, 0, 0);
        pose('LeftFoot', -knee * 0.4, 0, 0);
        pose('RightFoot', -knee * 0.4, 0, 0);
        shadow.scale.setScalar(Math.max(0.4, 1 - Math.max(0, hips) * 1.2));
      }
      const dt = Math.min(0.05, s - lastT || 0);
      lastT = s;
      for (const c of cash) {
        if (c.t <= 0) continue;
        c.t -= dt;
        c.v.y -= (c.note ? 3.2 : 6.5) * dt;
        if (c.note) { c.v.y = Math.max(c.v.y, -0.9); c.v.x += Math.sin(s * 6 + c.w.x) * dt * 1.5; }
        c.o.position.addScaledVector(c.v, dt);
        c.o.rotation.x += c.w.x * dt; c.o.rotation.y += c.w.y * dt; c.o.rotation.z += c.w.z * dt;
        if (c.t < 0.4) c.o.scale.setScalar(Math.max(0.001, c.t / 0.4));
        if (c.t <= 0) c.o.visible = false;
      }
      renderer.render(scene, cam);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      pmrem.dispose();
      cashGeo.forEach((g) => g.dispose());
      cashMat.forEach((m) => { (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose(); });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [framing, face, money]);

  return (
    <div
      ref={host}
      className={`puffin ${className}${ready ? ' is-ready' : ''}${failed ? ' is-fallback' : ''}`}
      role="img"
      aria-label={label}
      onClick={() => {
        if (!onClick) return;
        setLocal('wave', 1800);
        onClick();
      }}
    />
  );
}
