// 3D dice. The values come from the sealed draw; this only animates a throw
// that settles with those faces on top, inside the 2 s roll window.
// Falls back to the CSS dice when WebGL is not available.

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import DiceCSS from './DiceCSS.tsx';
import { webglOK } from '../three/Puffin.tsx';

// BoxGeometry material order is +x, -x, +y, -y, +z, -z. Opposite faces sum to 7.
const FACE_VALUES = [2, 5, 1, 6, 3, 4];
const NORMALS = [
  new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
];
const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};
const THROW_MS = 1750;
const TRAY_W = 9;
const DIE = 1.3;
const TRAY_D = 5;

/** Green casino felt with a printed gold ring and the portal name. */
function feltTexture() {
  const w = 1024, h = Math.round((1024 * TRAY_D) / TRAY_W);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.62);
  g.addColorStop(0, '#17845f');
  g.addColorStop(1, '#073d2c');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  // Fine fibre noise so the felt does not look like plastic.
  const img = x.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 14;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  x.putImageData(img, 0, 0);
  x.strokeStyle = 'rgba(255, 214, 110, .55)';
  x.lineWidth = 4;
  x.beginPath();
  x.ellipse(w / 2, h / 2, w * 0.36, h * 0.34, 0, 0, Math.PI * 2);
  x.stroke();
  x.lineWidth = 2;
  x.beginPath();
  x.ellipse(w / 2, h / 2, w * 0.33, h * 0.30, 0, 0, Math.PI * 2);
  x.stroke();
  x.fillStyle = 'rgba(255, 214, 110, .5)';
  x.font = '700 30px Rubik, Nunito, sans-serif';
  x.textAlign = 'center';
  x.fillText('BREAK PORTAL  ·  SEALED DRAW', w / 2, h * 0.93);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function faceTexture(n: number) {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(s * 0.4, s * 0.35, 10, s / 2, s / 2, s * 0.75);
  g.addColorStop(0, '#fffaf0');
  g.addColorStop(1, '#efe3cf');
  x.fillStyle = g;
  x.fillRect(0, 0, s, s);
  for (const [cx, cy] of PIPS[n]) {
    const px = s * (0.24 + cx * 0.26);
    const py = s * (0.24 + cy * 0.26);
    const r = n === 1 ? 30 : 22;
    const pg = x.createRadialGradient(px - 4, py - 5, 2, px, py, r);
    pg.addColorStop(0, '#2a0f63');
    pg.addColorStop(1, n === 1 ? '#c6124a' : '#6a3df0');
    x.fillStyle = pg;
    x.beginPath();
    x.arc(px, py, r, 0, Math.PI * 2);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Quaternion that puts face `value` on top, with a deterministic yaw. */
function restFor(value: number, yaw: number) {
  const i = FACE_VALUES.indexOf(value);
  const q = new THREE.Quaternion().setFromUnitVectors(NORMALS[i], new THREE.Vector3(0, 1, 0));
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(q);
}

interface Props { values: [number, number] | null; rollId: number; showTotal: boolean }

export default function Dice(props: Props) {
  const [gl] = useState(webglOK);
  if (!gl) return <DiceCSS {...props} />;
  return <Dice3D {...props} />;
}

function Dice3D({ values, rollId, showTotal }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ roll: (v: [number, number], instant: boolean) => void } | null>(null);
  const [landed, setLanded] = useState(true);

  useEffect(() => {
    const el = host.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2.5, 6, 3);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
    const rim = new THREE.DirectionalLight(0x9d7bff, 1.8);
    rim.position.set(-4, 3, -3);
    scene.add(key, rim);
    // The tray: felt floor, padded walls and a polished gold rail.
    const feltMap = feltTexture();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(TRAY_W, TRAY_D), new THREE.MeshStandardMaterial({ map: feltMap, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const pad = new THREE.MeshStandardMaterial({ color: 0x2a1460, roughness: 0.55 });
    const rail = new THREE.MeshPhysicalMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.22, clearcoat: 0.6 });
    const walls: THREE.BufferGeometry[] = [];
    ([[TRAY_W + 0.7, TRAY_D / 2 + 0.17, 0], [TRAY_W + 0.7, -TRAY_D / 2 - 0.17, 0], [TRAY_D, TRAY_W / 2 + 0.17, 1], [TRAY_D, -TRAY_W / 2 - 0.17, 1]] as const).forEach(([len, off, side]) => {
      const wg = new RoundedBoxGeometry(len, 0.55, 0.34, 3, 0.1);
      const tg = new RoundedBoxGeometry(len + 0.06, 0.12, 0.42, 3, 0.05);
      walls.push(wg, tg);
      const wall = new THREE.Mesh(wg, pad);
      const top = new THREE.Mesh(tg, rail);
      wall.position.y = 0.27;
      top.position.y = 0.6;
      [wall, top].forEach((m) => {
        if (side) { m.rotation.y = Math.PI / 2; m.position.x = off; } else m.position.z = off;
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
      });
    });

    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    const frameCam = (aspect: number) => {
      // Fit the whole tray, a little tilted so the dice read as 3D.
      const fitW = (TRAY_W + 1.2) / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / aspect;
      const fitD = (TRAY_D + 1.6) / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
      const d = Math.max(fitW, fitD) * 1.02;
      cam.position.set(0, d * 0.9, d * 0.44);
      cam.lookAt(0, 0, 0.15);
    };
    frameCam(2);

    const geo = new RoundedBoxGeometry(DIE, DIE, DIE, 5, 0.2);
    const mats = FACE_VALUES.map((v) => new THREE.MeshStandardMaterial({ map: faceTexture(v), roughness: 0.32, metalness: 0 }));
    const dice = [0, 1].map((i) => {
      const m = new THREE.Mesh(geo, mats);
      m.castShadow = true;
      m.position.set(i ? 1.1 : -1.1, DIE / 2, 0);
      m.quaternion.copy(restFor(1, i ? -0.5 : 0.35));
      scene.add(m);
      return m;
    });

    type Throw = { from: THREE.Vector3; to: THREE.Vector3; end: THREE.Quaternion; axis: THREE.Vector3; spin: number; delay: number };
    let throws: Throw[] = [];
    let t0 = 0;
    let settled = true;
    let dirty = true;

    api.current = {
      roll: (v, instant) => {
        throws = v.map((val, i) => {
          const seed = (rollId * 7 + i * 13 + val * 3) % 17;
          const to = new THREE.Vector3(i ? 1.0 + (seed % 3) * 0.25 : -1.1 - (seed % 3) * 0.2, DIE / 2, (seed % 5) * 0.22 - 0.4);
          return {
            from: new THREE.Vector3(i ? 6.2 : 5.4, 3.2 + i * 0.4, -1.6 + i * 1.2),
            to,
            end: restFor(val, (seed / 17) * 1.4 - 0.7),
            axis: new THREE.Vector3(0.6 + (seed % 3) * 0.2, 0.3, 1 - (seed % 4) * 0.15).normalize(),
            spin: Math.PI * (6 + (seed % 3)),
            delay: i * 110,
          };
        });
        t0 = performance.now();
        settled = false;
        if (instant) t0 -= THROW_MS + 400;
        setLanded(false);
      },
    };

    // Bounce height over normalised time: one arc in, two shrinking hops.
    const height = (u: number) => {
      if (u < 0.45) return 2.1 * (1 - (u / 0.45) ** 2);
      if (u < 0.72) { const p = (u - 0.45) / 0.27; return 0.55 * 4 * p * (1 - p); }
      if (u < 0.88) { const p = (u - 0.72) / 0.16; return 0.16 * 4 * p * (1 - p); }
      return 0;
    };

    let raf = 0;
    const tmp = new THREE.Quaternion();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const pr = renderer.getPixelRatio();
      if (renderer.domElement.width !== Math.floor(w * pr) || renderer.domElement.height !== Math.floor(h * pr)) {
        renderer.setSize(w, h); // also sets CSS size, so high-DPI screens are not cropped
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
        frameCam(cam.aspect);
        dirty = true;
      }
      if (settled && !dirty) return;
      dirty = false;
      if (throws.length && !settled) {
        let done = true;
        throws.forEach((th, i) => {
          const u = Math.max(0, Math.min(1, (now - t0 - th.delay) / THROW_MS));
          if (u < 1) done = false;
          const ease = 1 - (1 - u) ** 3;
          const d = dice[i];
          d.position.lerpVectors(th.from, th.to, Math.min(1, u / 0.72) ** 0.8);
          d.position.y = DIE / 2 + height(u);
          // Spin unwinds onto the resting orientation, so the drawn face ends on top.
          tmp.setFromAxisAngle(th.axis, (1 - ease) * th.spin);
          d.quaternion.copy(tmp).multiply(th.end);
        });
        if (done) { settled = true; setLanded(true); }
        dirty = true;
      }
      renderer.render(scene, cam);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      api.current = null;
      geo.dispose();
      walls.forEach((g) => g.dispose());
      feltMap.dispose();
      mats.forEach((m) => { m.map?.dispose(); m.dispose(); });
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // The scene is built once; rolls go through api.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!values) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    api.current?.roll(values, calm || !rollId);
  }, [values?.[0], values?.[1], rollId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="dice dice3d dice-board" role="img" aria-label={values ? `Dice: ${values[0]} and ${values[1]}` : 'Dice'}>
      <div className={`dice3d-stage${landed ? ' landed' : ''}`} ref={host} />
      {values && showTotal && (
        <div className="dice-total dice-pop">
          {values[0] + values[1]}
          <small>shuffles</small>
        </div>
      )}
    </div>
  );
}
