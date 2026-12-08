// 3D pond for the duck race. Positions come from the same duckProgress model as
// the 2D race, so each duck crosses the line at its sealed finishing rank.

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createStage, gloss, gold } from './stage.ts';
import { duckProgress, finishTime } from '../components/DuckRace.tsx';

const START = -9;
const FINISH = 9;
const OUT_W = 30;

function waterNormals() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const x = c.getContext('2d')!;
  const img = x.createImageData(s, s);
  const h = (u: number, v: number) =>
    Math.sin(u * 0.18) * 0.6 + Math.sin(v * 0.23 + u * 0.05) * 0.5 + Math.sin((u + v) * 0.11) * 0.4 + Math.sin(u * 0.41 - v * 0.33) * 0.25;
  for (let j = 0; j < s; j++)
    for (let i = 0; i < s; i++) {
      const dx = h(i + 1, j) - h(i - 1, j);
      const dy = h(i, j + 1) - h(i, j - 1);
      const k = (j * s + i) * 4;
      img.data[k] = 128 + dx * 70;
      img.data[k + 1] = 128 + dy * 70;
      img.data[k + 2] = 255;
      img.data[k + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 3);
  return t;
}

/** Soft white V-shaped foam trail, fading out behind the duck. */
function foam() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(255,255,255,.9)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(128, 26);
  x.lineTo(0, 2);
  x.lineTo(0, 62);
  x.lineTo(128, 38);
  x.closePath();
  x.filter = 'blur(4px)';
  x.fill();
  return new THREE.CanvasTexture(c);
}

function checkers() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const x = c.getContext('2d')!;
  for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 16, j * 16, 16, 16); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeDuck(body: THREE.Material, bib: THREE.Material) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 20), body);
  b.scale.set(1.25, 0.8, 0.95);
  b.castShadow = true;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 16), body);
  tail.position.set(-0.5, 0.18, 0);
  tail.rotation.z = 0.9;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 28, 18), body);
  head.position.set(0.3, 0.42, 0);
  const beakMat = gloss(0xff7a1a, 0.25);
  const beak = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), beakMat);
  beak.scale.set(1.5, 0.45, 1);
  beak.position.set(0.55, 0.38, 0);
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0b12, roughness: 0.05, clearcoat: 1 });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), eyeMat);
  e1.position.set(0.44, 0.5, 0.15);
  const e2 = e1.clone();
  e2.position.z = -0.15;
  const vest = new THREE.Mesh(new THREE.SphereGeometry(0.43, 24, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.2), bib);
  vest.scale.set(1.26, 0.8, 0.96);
  g.add(b, tail, head, beak, e1, e2, vest);
  return g;
}

interface Props { ducks: string[]; order: string[]; duration: number; startedAt: number | null; height: number; fontScale?: number }

export default function DuckPond3D({ ducks, order, duration, startedAt, height, fontScale = 1 }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const live = useRef({ ducks, order, duration, startedAt });
  live.current = { ducks, order, duration, startedAt };

  useEffect(() => {
    const el = host.current!;
    const n = Math.max(ducks.length, 1);
    const depth = Math.min(n * 1.05, 15);
    const sp = depth / n;
    const scale = Math.min(1, sp * 1.05);
    // Camera director: the wide overview is the resting shot; during the race the
    // camera glides between chase, side, head-on and finish-line shots, then orbits the winner.
    const ov = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    let camInit = false;
    const stage = createStage(el, {
      fov: 34,
      bloom: 0.4,
      threshold: 0.93,
      backdrop: 0.35,
      onResize: (w, h, cam) => {
        const a = w / h;
        const dist = 16 + Math.max(0, 1.9 - a) * 14 + depth * 0.25;
        ov.pos.set(1.4, dist * 0.95, dist * 0.55);
        ov.look.set(1.4, -0.4, 0);
        if (!camInit) { camInit = true; camPos.copy(ov.pos); camLook.copy(ov.look); }
        cam.position.copy(camPos);
        cam.lookAt(camLook);
      },
    });
    const { scene } = stage;
    scene.fog = new THREE.Fog(0x120a2e, 30, 60);
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
    sun.position.set(-6, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12 });
    scene.add(sun, new THREE.HemisphereLight(0xb6a4ff, 0x0b2a66, 0.9));

    // Water: rippling geometry plus a scrolling normal map for sparkle.
    const nm = waterNormals();
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(OUT_W, depth + 8, 96, 48),
      new THREE.MeshPhysicalMaterial({ color: 0x0b4fa8, roughness: 0.14, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 0.6, normalMap: nm, normalScale: new THREE.Vector2(0.5, 0.5), transparent: true, opacity: 0.94 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.receiveShadow = true;
    scene.add(water);
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(OUT_W, depth + 8), new THREE.MeshStandardMaterial({ color: 0x06204d }));
    bed.rotation.x = -Math.PI / 2;
    bed.position.y = -0.6;
    scene.add(bed);
    const pos = water.geometry.attributes.position as THREE.BufferAttribute;
    const base = Float32Array.from(pos.array as Float32Array);

    // Pool edge in glossy violet with a gold trim.
    const edgeMat = gloss(0x4a20c9, 0.3);
    const edges = new THREE.Group();
    [[0, -(depth / 2 + 4), OUT_W + 1, 1], [0, depth / 2 + 4, OUT_W + 1, 1]].forEach(([x, z, w, d]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), edgeMat);
      m.position.set(x, 0.05, z);
      edges.add(m);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.12), gold(0.2));
      trim.position.set(x, 0.38, z + (z < 0 ? 0.5 : -0.5));
      edges.add(trim);
    });
    scene.add(edges);

    // Lane ropes with buoys.
    const zOf = (lane: number) => (lane - (n - 1) / 2) * sp;
    const buoyGeo = new THREE.SphereGeometry(0.09 * Math.max(scale, 0.5), 10, 8);
    const buoyA = gloss(0xff3b6b, 0.2);
    const buoyB = gloss(0xe8ecff, 0.45);
    const ropeGeo = new THREE.CylinderGeometry(0.018, 0.018, FINISH - START + 3, 6);
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xdfe6ff, roughness: 0.6 });
    for (let l = 0; l <= n; l++) {
      const z = zOf(l) - sp / 2;
      const rope = new THREE.Mesh(ropeGeo, ropeMat);
      rope.rotation.z = Math.PI / 2;
      rope.position.set((START + FINISH) / 2, 0.03, z);
      scene.add(rope);
      for (let i = 0; i < 24; i++) {
        const b = new THREE.Mesh(buoyGeo, i % 2 ? buoyB : buoyA);
        b.position.set(START - 1.5 + i * 0.9, 0.02, z);
        scene.add(b);
      }
    }

    // Start line and the finish arch with bulbs.
    const startLine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, depth), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    startLine.position.set(START, 0.04, 0);
    scene.add(startLine);
    const finishLine = new THREE.Mesh(new THREE.PlaneGeometry(depth, 0.5), new THREE.MeshBasicMaterial({ map: checkers() }));
    finishLine.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    finishLine.position.set(FINISH, 0.03, 0);
    scene.add(finishLine);
    const arch = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 3.4, 20);
    const archMat = gold(0.18);
    [-1, 1].forEach((s) => {
      const p = new THREE.Mesh(postGeo, archMat);
      p.position.set(0, 1.7, s * (depth / 2 + 0.6));
      p.castShadow = true;
      arch.add(p);
    });
    const bannerTex = checkers();
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, depth + 1.4), [archMat, archMat, archMat, archMat, new THREE.MeshStandardMaterial({ map: bannerTex }), new THREE.MeshStandardMaterial({ map: bannerTex })]);
    banner.position.y = 3.3;
    arch.add(banner);
    const bulbs: THREE.MeshStandardMaterial[] = [];
    const bulbGeo = new THREE.SphereGeometry(0.07, 10, 8);
    for (let i = 0; i < Math.round(depth * 2.2); i++) {
      const m = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffc23a, emissiveIntensity: 2 });
      bulbs.push(m);
      const b = new THREE.Mesh(bulbGeo, m);
      b.position.set(0.14, 3.62, -(depth + 1.2) / 2 + (i / (Math.round(depth * 2.2) - 1)) * (depth + 1.2));
      arch.add(b);
    }
    arch.position.x = FINISH;
    scene.add(arch);

    // Ducks.
    const yellow = gloss(0xffcf1f, 0.22);
    const champ = gold(0.12);
    const bibs = [gloss(0x7c4dff, 0.3), gloss(0xff4fa3, 0.3), gloss(0x2ea8ff, 0.3), gloss(0x59c900, 0.3)];
    const wakeMat = new THREE.MeshBasicMaterial({ map: foam(), transparent: true, opacity: 0, depthWrite: false });
    const wakeGeo = new THREE.PlaneGeometry(1.4, 0.5);
    const rows = ducks.map((name, lane) => {
      const g = makeDuck(yellow, bibs[lane % bibs.length]);
      g.scale.setScalar(scale);
      g.position.set(START - 0.4, 0.12, zOf(lane));
      scene.add(g);
      const wake = new THREE.Mesh(wakeGeo, wakeMat.clone());
      wake.rotation.x = -Math.PI / 2;
      wake.position.y = 0.03;
      scene.add(wake);
      return { name, lane, g, wake, gold: false };
    });

    // Splash particles at the start.
    const splashGeo = new THREE.SphereGeometry(0.05, 6, 4);
    const splashMat = new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.9 });
    let drops: { m: THREE.Mesh; v: THREE.Vector3 }[] = [];
    let splashed = false;
    const labelEls = () => Array.from(labels.current?.children ?? []) as HTMLElement[];
    const v = new THREE.Vector3();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wantPos = new THREE.Vector3();
    const wantLook = new THREE.Vector3();
    let wonAt = 0;

    stage.onFrame((t, dt) => {
      const { order: ord, duration: dur, startedAt: at } = live.current;
      const rankOf = new Map(ord.map((d, i) => [d, i]));
      const now = Date.now();
      const elapsed = at === null ? 0 : Math.max(0, now - at) / 1000;
      const racing = at !== null && now >= at;
      const won = at !== null && elapsed >= finishTime(0, n, dur);

      // Gentle waves.
      if (!calm) {
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3];
          const y = base[i * 3 + 1];
          pos.setZ(i, Math.sin(x * 0.9 + t * 1.6) * 0.05 + Math.sin(y * 1.3 - t * 1.2) * 0.04);
        }
        pos.needsUpdate = true;
        nm.offset.set(t * 0.02, t * 0.013);
      }

      if (racing && !splashed) {
        splashed = true;
        drops = Array.from({ length: Math.min(120, n * 8) }, (_, i) => {
          const m = new THREE.Mesh(splashGeo, splashMat);
          m.position.set(START, 0.1, zOf(i % n) + (Math.random() - 0.5) * sp);
          scene.add(m);
          return { m, v: new THREE.Vector3(Math.random() * 2, 2 + Math.random() * 3, (Math.random() - 0.5) * 1.5) };
        });
      }
      if (at === null) splashed = false;
      drops = drops.filter((d) => {
        d.v.y -= 9.8 * dt;
        d.m.position.addScaledVector(d.v, dt);
        if (d.m.position.y < 0) { scene.remove(d.m); return false; }
        return true;
      });

      const els = labelEls();
      const rect = el.getBoundingClientRect();
      // Only the current top three keep a label mid-race, so names never pile up.
      const lead = new Set(at === null ? [] : rows
        .map((r) => ({ r, x: duckProgress(rankOf.get(r.name) ?? 0, n, elapsed, dur, r.name) }))
        .sort((a, b) => b.x - a.x).slice(0, 3).map((o) => o.r.name));
      rows.forEach((r, i) => {
        const rank = rankOf.get(r.name) ?? 0;
        const x = at === null ? 0 : duckProgress(rank, n, elapsed, dur, r.name);
        const done = at !== null && elapsed >= finishTime(rank, n, dur);
        const prevX = r.g.position.x;
        r.g.position.x = START - 0.4 + x * (FINISH - START + 0.8);
        const speed = Math.max(0, (r.g.position.x - prevX) / Math.max(dt, 0.001));
        r.g.position.y = 0.12 + (calm ? 0 : Math.sin(t * 4 + r.lane) * 0.05);
        r.g.rotation.z = calm ? 0 : Math.sin(t * 5 + r.lane * 1.7) * 0.06 - Math.min(speed, 4) * 0.02;
        r.g.rotation.x = calm ? 0 : Math.sin(t * 3 + r.lane) * 0.05;
        const isChamp = won && rank === 0;
        if (isChamp !== r.gold) {
          r.gold = isChamp;
          r.g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material === yellow || m.material === champ)) m.material = isChamp ? champ : yellow; });
        }
        if (isChamp) r.g.rotation.y = Math.sin(t * 3) * 0.4;
        const wm = r.wake.material as THREE.MeshBasicMaterial;
        wm.opacity = racing && !done ? Math.min(0.75, speed * 0.35) : 0;
        r.wake.position.set(r.g.position.x - 0.7 * scale, 0.03, r.g.position.z);
        r.wake.scale.set(scale * (0.6 + Math.min(speed, 3) * 0.3), scale, 1);
        const lab = els[i];
        if (lab) {
          v.set(r.g.position.x + 0.2 * scale, r.g.position.y + 1 * scale, r.g.position.z).project(stage.camera);
          const half = lab.offsetWidth / 2 + 6;
          const px = Math.min(rect.width - half, Math.max(half, ((v.x + 1) / 2) * rect.width));
          lab.style.transform = `translate(${px}px, ${((1 - v.y) / 2) * rect.height}px) translate(-50%, -100%)`;
          lab.style.opacity = v.z > 1 || Math.abs(v.x) > 1.05 || v.y > 1.1 || v.y < -1.05 ? '0' : '';
          const txt = `${done && rank < 3 ? `${rank + 1}. ` : ''}${r.name}`;
          if (lab.textContent !== txt) lab.textContent = txt;
          lab.classList.toggle('champ', isChamp);
          lab.classList.toggle('dim', n > 8 && !isChamp && (!racing || (!(done && rank < 3) && (done || !lead.has(r.name)))));
        }
      });
      bulbs.forEach((m, i) => { m.emissiveIntensity = calm ? 1.6 : (Math.floor(t * (racing ? 8 : 2)) + i) % 3 === 0 ? 3.4 : 0.6; });

      // ---- Camera director ----
      const byX = [...rows].sort((a, b) => b.g.position.x - a.g.position.x);
      const front = byX[0];
      const top3z = byX.slice(0, 3).reduce((a, r) => a + r.g.position.z, 0) / Math.min(3, byX.length);
      if (won && !wonAt) wonAt = t;
      if (!won) wonAt = 0;
      let ease = 2.2;
      if (calm || !front || at === null) {
        wantPos.copy(ov.pos); wantLook.copy(ov.look);
        if (!calm) wantPos.x += Math.sin(t * 0.25) * 1.2;
      } else if (won) {
        const champRow = rows.find((r) => (rankOf.get(r.name) ?? 0) === 0) ?? front;
        const k = t - wonAt;
        if (k < 10) {
          // Slow orbit around the winning duck.
          const a = 0.6 + k * 0.55;
          const R = 2.6 * Math.max(scale, 0.6) + 1.2;
          wantPos.set(champRow.g.position.x + Math.cos(a) * R, 1.1 + 0.4 * Math.max(scale, 0.6), champRow.g.position.z + Math.sin(a) * R);
          wantLook.set(champRow.g.position.x, 0.35 * scale + 0.1, champRow.g.position.z);
          ease = 3;
        } else { wantPos.copy(ov.pos); wantLook.copy(ov.look); ease = 1.2; }
      } else if (!racing) {
        // Countdown: low shot along the start line.
        wantPos.set(START - 3.5, 1.5, (n - 1) / 2 * sp * 0.4 + 3.5);
        wantLook.set(START + 1.5, 0.2, 0);
      } else {
        const lx = front.g.position.x;
        const shot = lx > FINISH - 4.5 ? 4 : Math.floor(elapsed / 2.8) % 4;
        const s = Math.max(scale, 0.6);
        if (shot === 0) { wantPos.set(lx - 4.2 * s - 1, 1.5 + s, front.g.position.z + 2.2); wantLook.set(lx + 2, 0.2, front.g.position.z); }
        else if (shot === 1) { wantPos.set(lx + 0.6, 1.1 + s * 0.6, top3z + 3.2 + s * 1.5); wantLook.set(lx - 0.6, 0.25, top3z); }
        else if (shot === 2) { wantPos.set(lx + 4.2 * s + 1.6, 1.5 + s * 0.6, front.g.position.z + 0.8); wantLook.set(lx, 0.3, front.g.position.z); }
        else if (shot === 3) { wantPos.copy(ov.pos); wantLook.copy(ov.look); wantLook.x = (ov.look.x + lx) / 2; }
        else { wantPos.set(FINISH + 3.2, 1.5, front.g.position.z + 3); wantLook.set(FINISH - 1.5, 0.25, front.g.position.z); }
        // A touch of handheld shake while racing.
        wantPos.y += Math.sin(t * 9) * 0.02;
      }
      const f = 1 - Math.exp(-dt * ease);
      camPos.lerp(wantPos, f);
      camLook.lerp(wantLook, f);
      stage.camera.position.copy(camPos);
      stage.camera.lookAt(camLook);
    });
    return () => stage.dispose();
  }, [ducks.join('\u0001')]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="pond3d" style={{ height }}>
      <div ref={host} className="pond3d-canvas" />
      <div ref={labels} className="pond3d-labels" aria-hidden="true" style={{ fontSize: `${Math.max(10, Math.min(13, 200 / Math.max(ducks.length, 1) + 8)) * fontScale}px` }}>
        {ducks.map((d) => <span key={d}>{d}</span>)}
      </div>
    </div>
  );
}
