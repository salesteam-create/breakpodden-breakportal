// One WebGL canvas for every 3D prop on the page (game tiles, banners, prizes).
// Each <Model3D> is just a DOM slot; a single renderer draws every visible
// model into its slot with scissor rectangles, so there is one GPU context
// and one render loop however many props are on screen. The canvas scrolls
// with the page (translateY each frame) so models never lag behind their tiles.
//
// Models were generated with Higgsfield (image to 3D) from the game art and
// shrunk offline (quantized geometry, 640 px texture). They load from
// ./models/<name>.glb.wasm next to the page (binary glTF; the .wasm suffix only
// because the artifact host serves a fixed list of extensions). The still image shows until then.

import { useEffect, useRef, type CSSProperties } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { webglOK } from './gl.ts';

export type ModelName = 'dice' | 'wheel' | 'duck' | 'jersey' | 'cards' | 'shield' | 'chest' | 'trophy' | 'coin';

/** How a model moves when idle. */
export type Motion = 'sway' | 'spin' | 'bob' | 'still';

interface View {
  el: HTMLElement;
  root: THREE.Group;
  pivot: THREE.Group;
  motion: Motion;
  phase: number;
  turn: number;
  hover: number;
  hoverTo: number;
  spinKick: number;
  pop: number;
  shown: boolean;
}

const cache = new Map<ModelName, Promise<THREE.Object3D>>();
const loader = new GLTFLoader();

export function load(name: ModelName) {
  let p = cache.get(name);
  if (!p) {
    p = loader.loadAsync(`./models/${name}.glb.wasm`).then((g) => {
      const obj = g.scene;
      // Glossy toy finish: swap the matte scan material for a clear-coated one.
      obj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const src = m.material as THREE.MeshStandardMaterial;
        m.material = new THREE.MeshPhysicalMaterial({
          map: src.map, roughness: 0.36, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 1.05, side: THREE.FrontSide,
        });
      });
      // Centre on the origin and scale to a unit sphere.
      const box = new THREE.Box3().setFromObject(obj);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      obj.position.sub(sphere.center);
      const wrap = new THREE.Group();
      wrap.add(obj);
      wrap.scale.setScalar(1 / sphere.radius);
      return wrap;
    });
    cache.set(name, p);
  }
  return p;
}

let layer: ReturnType<typeof makeLayer> | null | undefined;

function makeLayer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);
  // Views can overlap (chest box over the cards box): clear colour once per frame, only depth per view.
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  canvas.className = 'models-layer';
  canvas.setAttribute('aria-hidden', 'true');
  // Lives inside the main column so the sticky top bar and the sidebar stay on top of it.
  let parent: HTMLElement = document.body;
  const attach = () => {
    const m = (document.querySelector('.main') as HTMLElement | null) ?? document.body;
    if (m !== parent || !canvas.isConnected) { parent = m; m.prepend(canvas); }
  };
  attach();

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  // Warm key, violet-pink rim and a soft gold bounce from below: reads as studio-lit toys on the lobby colours.
  const key = new THREE.DirectionalLight(0xffeedd, 2.3);
  key.position.set(2, 3, 4);
  const rim = new THREE.DirectionalLight(0xe2b4ff, 2.0);
  rim.position.set(-3, 2, -2.5);
  const kick = new THREE.DirectionalLight(0xff7ad9, 0.9);
  kick.position.set(3.5, 0.5, -2);
  const bounce = new THREE.DirectionalLight(0xffb45a, 0.35);
  bounce.position.set(0, -3, 2);
  scene.add(key, rim, kick, bounce, new THREE.AmbientLight(0xffffff, 0.22));
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  const dist = 0.9 / Math.sin(THREE.MathUtils.degToRad(13));

  const views = new Set<View>();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, raf = 0, last = performance.now(), drew = false;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (w !== innerWidth || h !== innerHeight) {
      w = innerWidth;
      h = innerHeight;
      renderer.setSize(w, h);
    }
    if (!canvas.isConnected) attach();
    // Pin the canvas to the viewport origin; between frames it scrolls with the page.
    const pr = parent.getBoundingClientRect();
    canvas.style.transform = `translate3d(${-pr.left}px, ${-pr.top}px, 0)`;
    if (!views.size) { if (drew) { renderer.setScissorTest(false); renderer.clear(); drew = false; } return; }
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    drew = true;
    for (const v of views) {
      v.root.visible = false;
    }
    for (const v of views) {
      if (!v.pivot.children.length) continue;
      const r = v.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > h || r.right < 0 || r.left > w || r.width < 2) continue;
      // Clip to the element's nearest clipping ancestor, if it asked for it.
      const clipEl = v.el.closest('[data-clip3d]') as HTMLElement | null;
      let cx = r.left, cy = r.top, cw = r.width, ch = r.height;
      if (clipEl) {
        const c = clipEl.getBoundingClientRect();
        const x0 = Math.max(cx, c.left), y0 = Math.max(cy, c.top);
        const x1 = Math.min(cx + cw, c.right), y1 = Math.min(cy + ch, c.bottom);
        if (x1 <= x0 || y1 <= y0) continue;
        [cx, cy, cw, ch] = [x0, y0, x1 - x0, y1 - y0];
      }
      v.hover += (v.hoverTo - v.hover) * Math.min(1, dt * 9);
      v.spinKick = Math.max(0, v.spinKick - dt * 1.6);
      v.pop = Math.max(0, v.pop - dt * 2.2);
      if (!calm) {
        const k = t + v.phase;
        if (v.motion === 'spin') v.turn += dt * 0.9;
        const sway = v.motion === 'sway' ? Math.sin(k * 0.9) * 0.38 : v.motion === 'bob' ? Math.sin(k * 0.7) * 0.18 : 0;
        // A quick full turn when hovered, eased out.
        v.pivot.rotation.y = v.turn + sway + easeTurn(v.spinKick);
        v.pivot.rotation.x = Math.sin(k * 0.8) * 0.06 + 0.12;
        v.pivot.position.y = v.motion === 'still' ? 0 : Math.sin(k * 1.4) * 0.05 + v.hover * 0.08;
      }
      const s = 1 + v.hover * 0.08 + Math.sin(v.pop * Math.PI) * 0.18;
      v.pivot.scale.setScalar(s);
      v.root.visible = true;
      cam.aspect = r.width / r.height;
      const fit = r.width < r.height ? dist / cam.aspect : dist;
      cam.position.set(0, 0, fit);
      cam.updateProjectionMatrix();
      renderer.setViewport(r.left, h - r.bottom, r.width, r.height);
      renderer.setScissor(cx, h - cy - ch, cw, ch);
      renderer.clearDepth();
      renderer.render(scene, cam);
      v.root.visible = false;
      if (!v.shown) {
        v.shown = true;
        v.el.classList.add('m3d-on');
      }
    }
  };
  raf = requestAnimationFrame(frame);

  return {
    add(v: View) {
      views.add(v);
      scene.add(v.root);
    },
    remove(v: View) {
      views.delete(v);
      scene.remove(v.root);
    },
    stop() {
      cancelAnimationFrame(raf);
    },
  };
}

/** Eased extra turn after a hover kick: one full spin that settles. */
function easeTurn(k: number) {
  const p = 1 - k;
  return k > 0 ? (1 - (1 - p) ** 3) * Math.PI * 2 : 0;
}

function getLayer() {
  if (layer === undefined) layer = webglOK() ? makeLayer() : null;
  return layer;
}

interface Props {
  name: ModelName;
  /** Still image shown until the model is ready, and on devices without WebGL. */
  poster: string;
  motion?: Motion;
  /** Starting turn in radians, so a row of models does not move in lockstep. */
  turn?: number;
  className?: string;
  style?: CSSProperties;
  /** Spin and grow when this ancestor is hovered (defaults to the slot's parent). */
  hoverParent?: boolean;
  /** Bump this number to make the model pop once. */
  pop?: number;
}

export default function Model3D({ name, poster, motion = 'sway', turn = 0, className = '', style, hoverParent = true, pop = 0 }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<View | null>(null);

  useEffect(() => {
    const el = host.current!;
    const L = getLayer();
    if (!L) return;
    const pivot = new THREE.Group();
    const root = new THREE.Group();
    root.add(pivot);
    root.visible = false;
    const v: View = { el, root, pivot, motion, phase: Math.random() * 10, turn, hover: 0, hoverTo: 0, spinKick: 0, pop: 0, shown: false };
    view.current = v;
    L.add(v);
    let alive = true;
    load(name).then((src) => { if (alive) pivot.add(src.clone()); }).catch(() => {});
    const trigger = hoverParent ? el.parentElement : el;
    const enter = () => { v.hoverTo = 1; if (v.spinKick <= 0.05) v.spinKick = 1; };
    const leave = () => { v.hoverTo = 0; };
    trigger?.addEventListener('pointerenter', enter);
    trigger?.addEventListener('pointerleave', leave);
    trigger?.addEventListener('focusin', enter);
    trigger?.addEventListener('focusout', leave);
    return () => {
      alive = false;
      L.remove(v);
      el.classList.remove('m3d-on');
      trigger?.removeEventListener('pointerenter', enter);
      trigger?.removeEventListener('pointerleave', leave);
      trigger?.removeEventListener('focusin', enter);
      trigger?.removeEventListener('focusout', leave);
    };
  }, [name, motion, turn, hoverParent]);

  useEffect(() => { if (pop && view.current) view.current.pop = 1; }, [pop]);

  return (
    <div ref={host} className={`m3d ${className}`} style={style} aria-hidden="true">
      <img src={poster} alt="" draggable={false} />
    </div>
  );
}
