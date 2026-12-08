// Shared 3D stage for the games: renderer, studio reflections, bloom and a
// render loop that pauses off screen. The studio panorama (generated with
// Higgsfield) is both the blurred backdrop and the reflection map, so gold
// and gloss pick up real-looking light.

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import studioUrl from '../assets/art/studio.jpg';

let studio: Promise<THREE.Texture> | null = null;
const loadStudio = () =>
  (studio ??= new THREE.TextureLoader().loadAsync(studioUrl).then((t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }));

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Called every frame with the time in seconds; return false to skip rendering this frame. */
  onFrame: (fn: (t: number, dt: number) => boolean | void) => void;
  dispose: () => void;
}

export function createStage(
  el: HTMLElement,
  opts: { fov?: number; keepBackground?: boolean; bloom?: number; threshold?: number; backdrop?: number; exposure?: number; onResize?: (w: number, h: number, cam: THREE.PerspectiveCamera) => void } = {},
): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120a2e);
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 32, 1, 0.1, 200);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT: THREE.WebGLRenderTarget | null = null;
  let alive = true;
  void loadStudio().then((tex) => {
    if (!alive) return;
    envRT = pmrem.fromEquirectangular(tex);
    scene.environment = envRT.texture;
    if (opts.keepBackground) return;
    scene.background = tex;
    scene.backgroundBlurriness = 0.32;
    scene.backgroundIntensity = opts.backdrop ?? 0.45;
  });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), opts.bloom ?? 0.45, 0.4, opts.threshold ?? 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const fns: ((t: number, dt: number) => boolean | void)[] = [];
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  io.observe(el);
  let raf = 0;
  let last = performance.now();
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible || document.hidden) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    const pr = renderer.getPixelRatio();
    if (renderer.domElement.width !== Math.floor(w * pr) || renderer.domElement.height !== Math.floor(h * pr)) {
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      bloom.resolution.set(w, h);
      camera.aspect = w / h;
      opts.onResize?.(w, h, camera);
      camera.updateProjectionMatrix();
    }
    let draw = false;
    for (const f of fns) if (f(now / 1000, dt) !== false) draw = true;
    if (draw || !fns.length) composer.render(dt);
  };
  raf = requestAnimationFrame(loop);

  return {
    renderer,
    scene,
    camera,
    onFrame: (fn) => fns.push(fn),
    dispose: () => {
      alive = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      envRT?.dispose();
      pmrem.dispose();
      composer.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
        mats.forEach((x) => {
          Object.values(x).forEach((v) => { if (v instanceof THREE.Texture) v.dispose(); });
          x.dispose();
        });
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** CSS cubic-bezier easing, solved numerically. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const a = (t: number, p1: number, p2: number) => 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 30; i++) {
      t = (lo + hi) / 2;
      if (a(t, x1, x2) < x) lo = t; else hi = t;
    }
    return a(t, y1, y2);
  };
}

/** Gold and glossy materials shared by the games. */
export const gold = (rough = 0.22) => new THREE.MeshPhysicalMaterial({ color: 0xffc94a, metalness: 1, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.15 });
export const gloss = (color: number, rough = 0.3) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.1, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.08 });
