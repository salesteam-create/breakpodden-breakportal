// The host: a rigged 3D casino host (generated with Higgsfield image to 3D,
// auto-rigged, six motion-captured clips). An AnimationMixer crossfades the
// clips; on top of that he flips a casino chip between his hands while idle,
// and throws coins and kr notes when a winner is revealed. His head follows
// the cursor. The model loads from ./models/host.glb.wasm next to the page
// (binary glTF; the suffix only because the artifact host serves fixed types).

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { currentMood, onMood, type Mood } from '../lib/mood.ts';
import { webglOK } from './gl.ts';

let source: Promise<GLTF> | null = null;
const loadHost = () => (source ??= new GLTFLoader().loadAsync('./models/host.glb.wasm'));

type Clip = 'Idle' | 'Cheer' | 'Wave' | 'Jump' | 'Throw' | 'Pump';

interface Props {
  className?: string;
  /** Fixed mood; otherwise the host follows the shared mood. */
  mood?: Mood;
  /** Camera framing: full body, a closer bust, or 'party' (pulled back, room for the money). */
  framing?: 'full' | 'bust' | 'party' | 'tall';
  /** Throw coins and notes while celebrating. */
  money?: boolean;
  /** Idle fidget is mostly tossing a gold coin and catching it. */
  coins?: boolean;
  /** Turn the body slightly towards the left or right of the screen. */
  face?: number;
  label?: string;
  onClick?: () => void;
}

/** A casino chip texture: coloured disc with white edge spots and a gold centre. */
function chipTexture(color: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';
  for (let i = 0; i < 8; i++) {
    g.save(); g.translate(64, 64); g.rotate((i / 8) * Math.PI * 2);
    g.fillRect(-7, -63, 14, 18); g.restore();
  }
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3;
  g.beginPath(); g.arc(64, 64, 38, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffcf4a'; g.beginPath(); g.arc(64, 64, 26, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function noteTexture() {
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
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default function Host({ className = '', mood, framing = 'full', money = false, coins = false, face = 0, label = 'The Break Portal host', onClick }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const moodRef = useRef<{ mood: Mood; changed: number; until: number }>({ mood: mood ?? 'idle', changed: 0, until: 0 });
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const setLocal = (m: Mood, hold: number) => {
    const now = performance.now();
    moodRef.current = { mood: m, changed: now, until: hold ? now + hold : 0 };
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
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.NeutralToneMapping;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new THREE.DirectionalLight(0xfff1e0, 2.2);
    key.position.set(2, 4, 3);
    const rim = new THREE.DirectionalLight(0xb6ff3b, 1.5);
    rim.position.set(-3, 2, -2.5);
    const fill = new THREE.DirectionalLight(0x9d7bff, 1.3);
    fill.position.set(3, 1, -2);
    scene.add(key, rim, fill);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 48),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.002;
    scene.add(shadow);

    const cam = new THREE.PerspectiveCamera(framing === 'bust' ? 26 : 30, 1, 0.05, 50);
    const target = new THREE.Vector3(0, framing === 'bust' ? 1.2 : framing === 'party' ? 1.72 : framing === 'tall' ? 0.84 : 0.85, 0);
    if (framing === 'party') cam.position.set(0, 1.95, 7.2);
    else if (framing === 'tall') cam.position.set(0, 1.0, 3.35); // full body filling the frame
    else cam.position.set(0, framing === 'bust' ? 1.32 : 1.05, framing === 'bust' ? 3.4 : 4.4);
    cam.lookAt(target);

    // ---- Props: the chip he flips, and the money he throws -------------------
    const chipGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.016, 32);
    const chipEdge = new THREE.MeshStandardMaterial({ color: 0x7247f5, roughness: 0.35 });
    const chipFaces = [chipTexture('#7247f5'), chipTexture('#e8344e'), chipTexture('#2bb673')];
    const chipMats = chipFaces.map((t) => [
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }),
    ]);
    const flipChip = new THREE.Mesh(chipGeo, chipMats[0]);
    flipChip.visible = false;
    scene.add(flipChip);
    const coinGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.022, 24);
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffc53d, metalness: 0.9, roughness: 0.25, emissive: 0x6a3f00, emissiveIntensity: 0.4 });
    const flipCoin = new THREE.Mesh(coinGeo, coinMat);
    flipCoin.visible = false;
    flipCoin.scale.setScalar(1.5);
    scene.add(flipCoin);
    const noteTex = noteTexture();
    const noteGeo = new THREE.PlaneGeometry(0.32, 0.16);
    const noteMat = new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.7, side: THREE.DoubleSide });
    const cash: { o: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; t: number; kind: number }[] = [];
    const HAND = new THREE.Vector3();
    const HAND2 = new THREE.Vector3();

    const B: Record<string, THREE.Object3D> = {};
    let model: THREE.Object3D | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    const acts: Partial<Record<Clip, THREE.AnimationAction>> = {};
    let curClip: Clip | null = null;
    let hipsBase: THREE.Vector3 | null = null;

    const play = (name: Clip, fade = 0.35, once = false) => {
      const a = acts[name];
      if (!a || !mixer) return;
      const prev = curClip ? acts[curClip] : null;
      a.reset();
      a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      a.clampWhenFinished = once;
      a.enabled = true;
      a.setEffectiveTimeScale(1).setEffectiveWeight(1).play();
      if (prev && prev !== a) prev.crossFadeTo(a, fade, true);
      curClip = name;
    };

    const throwCash = (hand: string, side: number, count = 10) => {
      const b = B[hand];
      if (!b || !money) return;
      b.getWorldPosition(HAND);
      for (let i = 0; i < count; i++) {
        const kind = i % 3; // 0 coin, 1 note, 2 chip
        let item = cash.find((c) => c.t <= 0 && c.kind === kind);
        if (!item) {
          if (cash.length > 90) continue;
          const mesh = kind === 0 ? new THREE.Mesh(coinGeo, coinMat) : kind === 1 ? new THREE.Mesh(noteGeo, noteMat) : new THREE.Mesh(chipGeo, chipMats[i % 3]);
          item = { o: mesh, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 0, kind };
          scene.add(mesh);
          cash.push(item);
        }
        item.o.visible = true;
        item.o.position.copy(HAND);
        item.o.scale.setScalar(1);
        item.o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        item.v.set(side * (0.4 + Math.random() * 1.5), 2.2 + Math.random() * 1.8, 0.4 + Math.random() * 0.9);
        item.w.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 16);
        item.t = 2.6;
      }
    };

    let alive = true;
    loadHost()
      .then((g) => {
        if (!alive) return;
        model = SkeletonUtils.clone(g.scene);
        model.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.frustumCulled = false;
            const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
            m.roughness = Math.min(m.roughness ?? 1, 0.6);
            m.envMapIntensity = 0.8;
          }
          B[o.name] = o;
        });
        hipsBase = B.Hips ? B.Hips.position.clone() : null;
        model.scale.setScalar(1.6 / 1.7);
        model.rotation.y = face;
        scene.add(model);
        mixer = new THREE.AnimationMixer(model);
        for (const clip of g.animations) {
          const name = (clip.name.includes('Idle') ? 'Idle' : clip.name) as Clip;
          acts[name] = mixer.clipAction(clip);
        }
        play('Idle', 0);
        // Measure the posed, skinned body and normalise it to 1.6 units tall, feet on the floor.
        mixer.update(0);
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model, true);
        const k = 1.6 / Math.max(0.01, box.max.y - box.min.y);
        model.scale.multiplyScalar(k);
        model.position.y = -box.min.y * k;
        setReady(true);
      })
      .catch(() => setFailed(true));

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

    // Behaviour state: what he is doing right now and when to do the next thing.
    let shown: Mood | null = null;
    let nextAct = 0;
    let celebStep = 0;
    let thrownAt = -1;
    let flip = { t0: -10, n: 0, from: 'RightHand', to: 'LeftHand', coin: false, dur: 0.85 };
    const seed = Math.random() * 4;
    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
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
      const s = now / 1000;
      const m = moodRef.current;
      if (m.until && now > m.until) { m.mood = 'idle'; m.until = 0; m.changed = now; }

      if (mixer && model) {
        // Pick clips when the mood changes, and keep idle and celebration lively.
        if (shown !== m.mood) {
          shown = m.mood;
          celebStep = 0;
          if (m.mood === 'celebrate') { play('Cheer', 0.25); nextAct = s + (calm ? 3.5 : 2.2); }
          else if (m.mood === 'wave') { play('Wave', 0.3); nextAct = s + 2.6; }
          else if (m.mood === 'hop') { play('Pump', 0.25); nextAct = s + 1.5; }
          else { play('Idle', 0.45); nextAct = s + 4 + seed; }
        }
        if (s > nextAct) {
          if (m.mood === 'celebrate') {
            // Cheer, throw money, jump for joy, fist pump, repeat.
            const seq: [Clip, number][] = calm ? [['Cheer', 3.5]] : [['Throw', 1.9], ['Jump', 2.4], ['Pump', 1.5], ['Throw', 1.9], ['Cheer', 2.2]];
            const [clip, len] = seq[celebStep % seq.length];
            celebStep++;
            play(clip, 0.3);
            nextAct = s + len;
            if (clip === 'Throw') thrownAt = s + 0.75;
          } else if (m.mood === 'idle' || m.mood === 'wave' || m.mood === 'hop') {
            if (curClip !== 'Idle') { play('Idle', 0.45); nextAct = s + 3 + Math.random() * 2; }
            else if (!calm) {
              // Idle fidgets: flip a chip hand to hand, or the odd wave and fist pump.
              const r = Math.random();
              if (coins && r < 0.62) {
                // Thumb-flip a gold coin straight up and catch it in the same hand.
                const hand = Math.random() < 0.7 ? 'RightHand' : 'LeftHand';
                flip = { t0: s, n: flip.n, from: hand, to: hand, coin: true, dur: 1.05 }; nextAct = s + 1.6 + Math.random() * 1.4;
              } else if (coins && r < 0.85) {
                flip = { t0: s, n: flip.n, from: flip.to, to: flip.from === flip.to ? 'LeftHand' : flip.from, coin: true, dur: 0.85 }; nextAct = s + 2 + Math.random() * 1.5;
              } else if (!coins && r < 0.6) { flip = { t0: s, n: (flip.n + 1) % 3, from: flip.to, to: flip.from, coin: false, dur: 0.85 }; flipChip.material = chipMats[flip.n]; nextAct = s + 3.2 + Math.random() * 2; }
              else if (r < 0.8) { play('Wave', 0.35); nextAct = s + 2.6; }
              else { play('Pump', 0.3); nextAct = s + 1.5; }
            } else nextAct = s + 10;
          }
        }
        if (m.mood === 'nervous') acts.Idle?.setEffectiveTimeScale(1.5);
        else acts.Idle?.setEffectiveTimeScale(1);

        mixer.update(dt);
        // Keep him on the spot: drop sideways drift baked into the clips, keep the vertical bounce.
        if (B.Hips && hipsBase) { B.Hips.position.x = hipsBase.x; B.Hips.position.z = hipsBase.z; }
        // Head follows the cursor on top of the clip.
        mouse.sx += (mouse.x - mouse.sx) * 0.08;
        mouse.sy += (mouse.y - mouse.sy) * 0.08;
        if (B.Head && m.mood !== 'celebrate') {
          B.Head.rotation.y += Math.max(-0.5, Math.min(0.5, mouse.sx * 0.6)) - face * 0.5;
          B.Head.rotation.x += Math.max(-0.25, Math.min(0.25, mouse.sy * 0.25));
        }
        model.rotation.y = face + (calm ? 0 : Math.sin(s * 0.6 + seed) * 0.08);
        model.updateMatrixWorld(true);

        // The chip arcs from one hand to the other, spinning end over end.
        const fu = (s - flip.t0) / flip.dur;
        const tok = flip.coin ? flipCoin : flipChip;
        (flip.coin ? flipChip : flipCoin).visible = false;
        if (fu >= 0 && fu <= 1 && B[flip.from] && B[flip.to]) {
          B[flip.from].getWorldPosition(HAND);
          B[flip.to].getWorldPosition(HAND2);
          tok.visible = true;
          tok.position.lerpVectors(HAND, HAND2, fu);
          tok.position.y += Math.sin(fu * Math.PI) * (flip.from === flip.to ? 0.62 : 0.55) + 0.05;
          tok.rotation.set(fu * Math.PI * (flip.coin ? 10 : 6), 0.4, 0);
        } else tok.visible = false;

        if (thrownAt > 0 && s > thrownAt) {
          thrownAt = -1;
          throwCash('RightHand', -1, 12);
          throwCash('LeftHand', 1, 6);
        }
        if (m.mood === 'celebrate' && curClip === 'Cheer' && money && Math.floor(s * 1.4) !== Math.floor((s - dt) * 1.4)) {
          throwCash(Math.floor(s * 1.4) % 2 ? 'LeftHand' : 'RightHand', Math.floor(s * 1.4) % 2 ? 1 : -1, 5);
        }
        if (B.Hips) shadow.scale.setScalar(Math.max(0.5, 1 - Math.max(0, B.Hips.getWorldPosition(HAND).y - 0.95) * 1.2));
      }

      for (const c of cash) {
        if (c.t <= 0) continue;
        c.t -= dt;
        c.v.y -= (c.kind === 1 ? 3.2 : 6.5) * dt;
        if (c.kind === 1) { c.v.y = Math.max(c.v.y, -0.9); c.v.x += Math.sin(s * 6 + c.w.x) * dt * 1.5; }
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
      mixer?.stopAllAction();
      [chipGeo, coinGeo, noteGeo].forEach((g) => g.dispose());
      chipFaces.forEach((t) => t.dispose());
      noteTex.dispose();
      chipMats.flat().forEach((m) => m.dispose());
      [chipEdge, coinMat, noteMat].forEach((m) => m.dispose());
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [framing, face, money, coins]);

  return (
    <div
      ref={host}
      className={`puffin host3d ${className}${ready ? ' is-ready' : ''}${failed ? ' is-fallback' : ''}`}
      role="img"
      aria-label={label}
      onClick={() => {
        if (!onClick) return;
        setLocal('wave', 2600);
        onClick();
      }}
    />
  );
}
