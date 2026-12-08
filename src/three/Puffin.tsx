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
  /** Camera framing: full body or a closer bust. */
  framing?: 'full' | 'bust';
  /** Turn the body slightly towards the left or right of the screen. */
  face?: number;
  label?: string;
  onClick?: () => void;
}

export default function Puffin({ className = '', mood, framing = 'full', face = 0, label = 'Puffin, the Break Portal mascot', onClick }: Props) {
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
    const target = framing === 'bust' ? new THREE.Vector3(0, 1.12, 0) : new THREE.Vector3(0, 0.82, 0);
    cam.position.set(0, framing === 'bust' ? 1.25 : 1.05, framing === 'bust' ? 3.2 : 4.3);
    cam.lookAt(target);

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
      let mood: string = calm && m.mood !== 'idle' ? 'calm' : m.mood;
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
      if (mood === 'celebrate') { const p = (k % 0.8) / 0.8, j = Math.abs(Math.sin(p * Math.PI)); hips = j * 0.18; armL = 1.9; armR = -1.9; foreL = -0.3 + Math.sin(s * 12) * 0.25; foreR = 0.3 - Math.sin(s * 12) * 0.25; tilt = Math.sin(s * 6) * 0.12; }
      if (model) {
        model.position.y = hips;
        model.rotation.z = shake;
        model.rotation.y = face + sway;
        pose('Spine', lean + spine, 0, 0);
        pose('Spine01', spine, 0, 0);
        pose('Head', hx, hy, tilt);
        pose('neck', hx * 0.4, hy * 0.4, 0);
        pose('LeftArm', 0, 0, armL);
        pose('RightArm', 0, 0, armR);
        pose('LeftForeArm', 0, 0, foreL);
        pose('RightForeArm', 0, 0, foreR);
        shadow.scale.setScalar(1 - hips * 1.2);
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
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [framing, face]);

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
