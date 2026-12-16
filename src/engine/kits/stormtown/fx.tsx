// STORMTOWN FX. Every component is a pure function of its time input (seconds) -> deterministic per frame.
// Rain + splashes, branching lightning (stepped leader + return stroke + re-strikes), the conductor current (glow that
// travels a path top -> bottom and spreads in the soil), spire fire + smoke, the distant explosion (flash, fireball,
// mushroom, debris, shock ring, lingering glow), smoke columns, glint star, sunbeam, water down the gutter, raindrop.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {RNG, hash, noise1, toon, withColor, inkMat, hullOf} from './ink';
import {glowTex, streakTex, ringTex} from './tex';
import {mats} from './mats';
import {groundH} from './town';
import {LAYER_FX} from '../../look/post';
/** put an FX object (and children) on the premium render's FX layer: never inked, no AO */
export const fxLayer = <T extends THREE.Object3D>(o: T): T => { o.layers.set(LAYER_FX); o.traverse((c) => c.layers.set(LAYER_FX)); return o; };
import type {V3} from '../../core/clock';

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (c: string, o = 1) => new THREE.SpriteMaterial({map: glowTex(), color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
const V = (p: V3) => new THREE.Vector3(...p);

// ------------------------------------------------------------------ rain
/** rain around a centre (default: 12 m in front of the camera). intensity 0..1 (light..heavy). wind = slant (m/s along x) */
export const Rain: React.FC<{t: number; intensity?: number; at?: V3; radius?: number; wind?: number; splashes?: boolean; floorY?: number}> = ({t, intensity = 1, at, radius = 22, wind = 2.5, splashes = true, floorY}) => {
  const {camera} = useThree();
  const NS = 2600, NR = 420;
  const st = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({map: streakTex(), color: '#cfdcff', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false});
    const s = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.03, 0.9), m, NS); s.frustumCulled = false;
    const rm = new THREE.MeshBasicMaterial({map: ringTex(), color: '#dfe8ff', transparent: true, opacity: 0.7, depthWrite: false, fog: false});
    const r = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), rm, NR); r.frustumCulled = false;
    fxLayer(s); fxLayer(r); return {s, r};
  }, []);
  const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
  const c = at ? V(at) : camera.position.clone().addScaledVector(fwd, 12), H = 26, o = new THREE.Object3D(), n = Math.floor(NS * cl(intensity, 0.05, 1));
  const yaw = Math.atan2(camera.position.x - c.x, camera.position.z - c.z), tilt = Math.atan2(wind, 11);
  for (let i = 0; i < n; i++) {
    const hx = (hash(i, 1) - 0.5) * 2 * radius, hz = (hash(i, 2) - 0.5) * 2 * radius, ph = hash(i, 3), x = c.x + hx, z = c.z + hz;
    const gy = floorY ?? groundH(x, z), y = gy + H - ((t * 11 + ph * H) % H);
    o.position.set(x + (y - gy) * wind / 11 * 0.3, y, z); o.rotation.set(0, yaw, -tilt); o.scale.set(1, 1 + intensity * 0.6, 1); o.updateMatrix(); st.s.setMatrixAt(i, o.matrix);
  }
  st.s.count = n; st.s.instanceMatrix.needsUpdate = true; (st.s.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.3 * intensity;
  let k = 0;
  if (splashes) for (let i = 0; i < NR * intensity; i++) {
    const per = 0.35 + hash(i, 7) * 0.3, cyc = Math.floor((t + hash(i, 8) * per) / per), u = ((t + hash(i, 8) * per) % per) / per;
    const x = c.x + (hash(i * 31 + cyc, 4) - 0.5) * 2 * radius * 0.8, z = c.z + (hash(i * 17 + cyc, 5) - 0.5) * 2 * radius * 0.8, gy = floorY ?? groundH(x, z);
    o.position.set(x, gy + 0.03, z); o.rotation.set(0, 0, 0); const s = 0.05 + u * 0.32; o.scale.set(s, 1, s); o.updateMatrix(); st.r.setMatrixAt(k++, o.matrix);
  }
  st.r.count = k; st.r.instanceMatrix.needsUpdate = true;
  return <><primitive object={st.s} /><primitive object={st.r} /></>;
};

// ------------------------------------------------------------------ lightning
type Seg = {a: THREE.Vector3; b: THREE.Vector3; w: number; d: number};   // d = 0..1 order along the main channel (leader timing)
/** branching bolt geometry from top to bottom (midpoint displacement), seeded */
export function boltSegs(from: V3, to: V3, seed = 1, branches = 7): Seg[] {
  const r = RNG(seed * 7919 + 1), out: Seg[] = [];
  const zig = (a: THREE.Vector3, b: THREE.Vector3, rough: number, depth: number): THREE.Vector3[] => {
    let pts = [a, b];
    for (let l = 0; l < depth; l++) { const np: THREE.Vector3[] = [pts[0]]; for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1], len = p.distanceTo(q), m = p.clone().lerp(q, 0.4 + r() * 0.2); m.x += (r() - 0.5) * len * rough; m.z += (r() - 0.5) * len * rough; m.y += (r() - 0.5) * len * rough * 0.3; np.push(m, q); } pts = np; }
    return pts;
  };
  const A = V(from), B = V(to), main = zig(A, B, 0.55, 6);
  for (let i = 0; i + 1 < main.length; i++) out.push({a: main[i], b: main[i + 1], w: 1, d: i / (main.length - 1)});
  for (let k = 0; k < branches; k++) {
    const i0 = Math.floor((0.1 + r() * 0.6) * (main.length - 1)), p = main[i0], len = A.distanceTo(B) * (0.12 + r() * 0.25);
    const dir = new THREE.Vector3((r() - 0.5) * 1.6, -0.6 - r() * 0.6, (r() - 0.5) * 1.6).normalize(), br = zig(p, p.clone().addScaledVector(dir, len), 0.6, 4);
    for (let i = 0; i + 1 < br.length; i++) out.push({a: br[i], b: br[i + 1], w: 0.45, d: i0 / (main.length - 1) + (i / br.length) * 0.25});
    if (r() < 0.5) { const j = Math.floor(br.length * 0.5), q = br[j], d2 = new THREE.Vector3((r() - 0.5) * 1.6, -0.7, (r() - 0.5) * 1.6).normalize(), b2 = zig(q, q.clone().addScaledVector(d2, len * 0.45), 0.6, 3); for (let i = 0; i + 1 < b2.length; i++) out.push({a: b2[i], b: b2[i + 1], w: 0.25, d: i0 / (main.length - 1) + 0.2}); }
  }
  return out;
}
/** brightness of a strike at time t (s since the leader starts): leader 0..0.10, return stroke 0.10, re-strikes, gone by ~0.6 */
export const boltLevel = (t: number) => t < 0 ? 0 : t < 0.1 ? 0.35 : t < 0.18 ? 1 : t < 0.23 ? 0.25 : t < 0.3 ? 0.95 : t < 0.36 ? 0.2 : t < 0.42 ? 0.7 : Math.max(0, 0.5 - (t - 0.42) * 2.5);
/** use for Atmos flash: the sky/scene flash that goes with a strike */
export const boltFlash = (t: number) => (t < 0.1 ? 0.1 : boltLevel(t));
export const Bolt: React.FC<{from: V3; to: V3; t: number; seed?: number; width?: number; branches?: number; color?: string}> = ({from, to, t, seed = 1, width = 1, branches = 7, color = '#a8c4ff'}) => {
  const g = useMemo(() => {
    const segs = boltSegs(from, to, seed, branches), grp = new THREE.Group(), core: THREE.Mesh[] = [], glowM: THREE.Mesh[] = [];
    const cm = new THREE.MeshBasicMaterial({color: new THREE.Color('#ffffff').multiplyScalar(3), transparent: true, fog: false, toneMapped: false});
    const gm = new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    for (const s of segs) { const d = s.b.clone().sub(s.a), len = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), mid = s.a.clone().add(s.b).multiplyScalar(0.5);
      const c = new THREE.Mesh(cyl, cm); c.position.copy(mid); c.quaternion.copy(q); c.scale.set(0.09 * s.w * width, len, 0.09 * s.w * width); c.userData = s; core.push(c); grp.add(c);
      const h = new THREE.Mesh(cyl, gm); h.position.copy(mid); h.quaternion.copy(q); h.scale.set(0.55 * s.w * width, len, 0.55 * s.w * width); h.userData = s; glowM.push(h); grp.add(h); }
    const top = new THREE.Sprite(add(color, 0.9)), bot = new THREE.Sprite(add('#ffffff', 1)); top.position.copy(V(from)); bot.position.copy(V(to)); grp.add(top, bot);
    grp.traverse((o) => (o.frustumCulled = false)); fxLayer(grp);
    return {grp, core, glowM, cm, gm, top, bot};
  }, [from.join(), to.join(), seed, branches, width]);
  const lv = boltLevel(t), lead = t < 0.1 ? t / 0.1 : 1;
  g.grp.visible = lv > 0.01;
  for (const m of [...g.core, ...g.glowM]) { const s = m.userData as Seg; m.visible = s.d <= lead + 0.001 && (t >= 0.1 || s.w > 0.3); }
  g.cm.opacity = t < 0.1 ? 0.5 : lv; g.gm.opacity = 0.18 + 0.35 * lv;
  const span = V(from).distanceTo(V(to));
  g.top.scale.setScalar(Math.min(span * 0.2, 30 * width) * lv); g.bot.scale.setScalar(Math.min(span * 0.06, 1.6 * width) * lv * (t >= 0.1 ? 1 : 0)); (g.top.material as THREE.SpriteMaterial).opacity = 0.6 * lv;
  return <primitive object={g.grp} />;
};

// ------------------------------------------------------------------ the travelling current
const pathLen = (p: V3[]) => { let L = 0; const c = [0]; for (let i = 1; i < p.length; i++) { L += V(p[i]).distanceTo(V(p[i - 1])); c.push(L); } return {L, c}; };
export const pathAt = (p: V3[], u: number): THREE.Vector3 => { const {L, c} = pathLen(p), d = cl(u) * L; let i = 1; while (i < p.length - 1 && c[i] < d) i++; const k = (d - c[i - 1]) / Math.max(1e-6, c[i] - c[i - 1]); return V(p[i - 1]).lerp(V(p[i]), cl(k)); };
/** blue-white glow travelling a conductor path top -> bottom. u = 0..1 progress of the head (drive it with your timing).
 *  The path behind the head stays lit (fades with `fade`); a big soft glow rides the head. roots = soil branches at the end
 *  (drawn in the plane normal to `rootNormal`, e.g. [0,0,1] for the barn section), grown by `rootGrow` 0..1. */
export const Current: React.FC<{path: V3[]; u: number; fade?: number; color?: string; width?: number; roots?: number; rootGrow?: number; rootNormal?: V3; seed?: number}> = ({path, u, fade = 0, color = '#cfe6ff', width = 1, roots = 0, rootGrow = 0, rootNormal = [0, 0, 1], seed = 3}) => {
  const g = useMemo(() => {
    const grp = new THREE.Group(), cyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    const core = new THREE.MeshBasicMaterial({color: new THREE.Color(color).multiplyScalar(2.2), transparent: true, fog: false, toneMapped: false});
    const halo = new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false});
    const {c} = pathLen(path), segs: {m: THREE.Mesh; h: THREE.Mesh; u0: number; u1: number; a: THREE.Vector3; b: THREE.Vector3}[] = [], L = c[c.length - 1];
    for (let i = 1; i < path.length; i++) { const a = V(path[i - 1]), b = V(path[i]); const m = new THREE.Mesh(cyl, core), h = new THREE.Mesh(cyl, halo); grp.add(m, h); segs.push({m, h, u0: c[i - 1] / L, u1: c[i] / L, a, b}); }
    const head = new THREE.Sprite(add(color, 1)), head2 = new THREE.Sprite(add('#ffffff', 1)); grp.add(head, head2);
    // soil roots: fractal branches from the end point, in the section plane
    const r = RNG(seed), end = V(path[path.length - 1]), nrm = V(rootNormal).normalize(), side = new THREE.Vector3(0, 1, 0).cross(nrm).normalize();
    const rootSegs: {m: THREE.Mesh; h: THREE.Mesh; g0: number; a: THREE.Vector3; b: THREE.Vector3}[] = [];
    const grow = (p: THREE.Vector3, dir: THREE.Vector3, len: number, g0: number, depth: number) => { if (depth > 3) return; let cur = p.clone(); const n = 4;
      for (let i = 0; i < n; i++) { const d = dir.clone().addScaledVector(side, (r() - 0.5) * 0.7).addScaledVector(new THREE.Vector3(0, -1, 0), 0.35).normalize(), nx = cur.clone().addScaledVector(d, len / n); const m = new THREE.Mesh(cyl, core), h = new THREE.Mesh(cyl, halo); grp.add(m, h); rootSegs.push({m, h, g0: g0 + (i / n) * 0.35, a: cur.clone(), b: nx.clone()}); if (r() < 0.45) grow(nx, d.clone().addScaledVector(side, (r() - 0.5) * 1.5).normalize(), len * 0.55, g0 + (i / n) * 0.35, depth + 1); cur = nx; } };
    for (let k = 0; k < roots; k++) { const a = -Math.PI / 2 + (k / Math.max(1, roots - 1) - 0.5) * 2.0; grow(end, side.clone().multiplyScalar(Math.cos(a)).add(new THREE.Vector3(0, Math.sin(a), 0)).normalize(), 0.9 + r() * 0.6, 0, 0); }
    grp.traverse((o) => (o.frustumCulled = false)); fxLayer(grp);
    return {grp, segs, head, head2, core, halo, rootSegs, L};
  }, [path.map((p) => p.join()).join('|'), roots, seed, color]);
  const place = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number) => { const d = b.clone().sub(a), len = d.length(); m.visible = len > 1e-4; if (!m.visible) return; m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.scale.set(r, len, r); };
  const lit = 1 - fade, w = width;
  for (const s of g.segs) { const k = cl((u - s.u0) / Math.max(1e-6, s.u1 - s.u0)); if (k <= 0 || lit <= 0) { s.m.visible = s.h.visible = false; continue; } const b = s.a.clone().lerp(s.b, k); place(s.m, s.a, b, 0.04 * w); place(s.h, s.a, b, 0.14 * w); }
  for (const s of g.rootSegs) { const k = cl((rootGrow - s.g0) / 0.35); if (k <= 0 || lit <= 0) { s.m.visible = s.h.visible = false; continue; } const b = s.a.clone().lerp(s.b, k); place(s.m, s.a, b, 0.022 * w); place(s.h, s.a, b, 0.08 * w); }
  g.core.opacity = lit; g.halo.opacity = 0.32 * lit;
  const hp = pathAt(path, u), on = u > 0 && u < 1.02 && lit > 0; g.head.visible = g.head2.visible = on; g.head.position.copy(hp); g.head2.position.copy(hp); g.head.scale.setScalar(0.9 * w); g.head2.scale.setScalar(0.3 * w);
  return <primitive object={g.grp} />;
};

// ------------------------------------------------------------------ fire + smoke
const smokeMat = () => toon('smoke', {color: '#ffffff', ink: '#1a1418', transparent: false, emissive: new THREE.Color('#2a1a20')});
/** smoke column: puffs rise and grow. dark 0..1 (0 = pale dust, 1 = black). rate scales density. */
export const Smoke: React.FC<{at: V3; t: number; scale?: number; dark?: number; rise?: number; drift?: V3; n?: number; seed?: number}> = ({at, t, scale = 1, dark = 0.6, rise = 2.2, drift = [1.2, 0, 0.3], n = 40, seed = 1}) => {
  const im = useMemo(() => { const g = withColor(new THREE.IcosahedronGeometry(0.5, 1)); const m = new THREE.InstancedMesh(g, smokeMat(), n); m.frustumCulled = false; m.castShadow = false; return m; }, [n]);
  const o = new THREE.Object3D(), c = new THREE.Color(), life = 6;
  for (let i = 0; i < n; i++) { const ph = hash(i, seed), age = ((t + ph * life) % life), k = age / life, y = at[1] + age * rise * scale, s = scale * (1 + k * 3.5) * (0.8 + hash(i, seed + 3) * 0.5);
    o.position.set(at[0] + drift[0] * age * scale + (hash(i, seed + 1) - 0.5) * scale * (0.5 + k), y, at[2] + drift[2] * age * scale + (hash(i, seed + 2) - 0.5) * scale * (0.5 + k)); o.scale.setScalar(s * (k > 0.85 ? (1 - k) / 0.15 : 1)); o.rotation.set(ph * 6, ph * 3, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    c.set('#e8dcd0').lerp(new THREE.Color('#2a2228'), dark).lerp(new THREE.Color('#8a8090'), k * 0.4); im.setColorAt(i, c); }
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  return <primitive object={im} />;
};
/** teardrop flame tongue: base at y=0, tip at y=1, radius 0.5 */
const TONGUE = (() => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 14; i++) { const t = i / 14, y = t, rr = 0.5 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5 + 0.0001) * Math.pow(1 - t, 0.9) * (t < 0.15 ? 0.6 + t * 2.6 : 1); pts.push(new THREE.Vector2(Math.max(1e-3, rr), y)); } return new THREE.LatheGeometry(pts, 10); })();
/** layered toon fire: 3 colour shells of flickering tongues (red outer, orange, yellow core) with ink edges, detaching licks,
 *  embers, heat glow and a dark smoke column. size = flame height in metres. Deterministic in t. */
export const Fire: React.FC<{at: V3; t: number; size?: number; smoke?: boolean; seed?: number; spread?: number}> = ({at, t, size = 3, smoke = true, seed = 2, spread = 1}) => {
  const LAY = [{c: '#e8401a', n: 14, r: 0.5, h: 1.0, w: 0.26}, {c: '#ff9a2a', n: 11, r: 0.34, h: 0.78, w: 0.21}, {c: '#ffe27a', n: 8, r: 0.18, h: 0.55, w: 0.16}], NL = 12;
  const g = useMemo(() => {
    const grp = new THREE.Group();
    const lay = LAY.map((L) => { const mat = new THREE.MeshBasicMaterial({color: new THREE.Color(L.c).multiplyScalar(1.35), fog: false, toneMapped: false}); const im = new THREE.InstancedMesh(TONGUE, mat, L.n + NL); const hull = new THREE.InstancedMesh(hullOf(TONGUE), inkMat('#5a140c', 1.2), L.n + NL); grp.add(hull, im); return {im, hull}; });
    const glowS = fxLayer(new THREE.Sprite(add('#ff7a2a', 0.85))); grp.add(glowS);
    const emb = Array.from({length: 30}, () => { const sp = fxLayer(new THREE.Sprite(add('#ffc060', 1))); grp.add(sp); return sp; });
    grp.traverse((o) => { o.frustumCulled = false; (o as any).castShadow = false; }); return {grp, lay, glowS, emb};
  }, []);
  const o = new THREE.Object3D(), S = size;
  LAY.forEach((L, li) => { const {im, hull} = g.lay[li]; let k = 0;
    for (let i = 0; i < L.n; i++) { const a = (i / L.n) * Math.PI * 2 + li * 0.7 + hash(i, seed) * 0.6, rr = S * L.r * spread * (0.5 + 0.5 * hash(i, seed + li)), fl = noise1(t * 5.5 + i * 1.7 + li * 3, seed + li), sway = (noise1(t * 2.2 + i, seed + 9) - 0.5) * 0.5;
      o.position.set(at[0] + Math.cos(a) * rr, at[1] + li * 0.02 * S, at[2] + Math.sin(a) * rr); o.rotation.set(sway * 0.6, 0, sway); const h = S * L.h * (0.6 + 0.65 * fl), w = S * L.w * (0.85 + 0.3 * (1 - fl)); o.scale.set(w, h, w); o.updateMatrix(); im.setMatrixAt(k, o.matrix); hull.setMatrixAt(k, o.matrix); k++; }
    for (let i = 0; i < NL; i++) { const per = 0.55 + hash(i, li + 20) * 0.3, u = ((t + hash(i, li + 30) * per) % per) / per, a = hash(i, li + 40) * Math.PI * 2, rr = S * L.r * 0.8 * spread;   // licks: detach, rise, shrink
      o.position.set(at[0] + Math.cos(a) * rr + u * 0.2 * S, at[1] + S * L.h * (0.75 + u * 0.9), at[2] + Math.sin(a) * rr); o.rotation.set(0, 0, (hash(i, 3) - 0.5) * 0.5); const sc = S * L.w * 0.45 * (1 - u) * (li === 0 ? 1 : 0.7); o.scale.set(sc, sc * 1.8, sc); o.updateMatrix(); im.setMatrixAt(k, o.matrix); hull.setMatrixAt(k, o.matrix); k++; }
    im.count = hull.count = k; im.instanceMatrix.needsUpdate = hull.instanceMatrix.needsUpdate = true; });
  g.glowS.position.set(at[0], at[1] + S * 0.45, at[2]); g.glowS.scale.setScalar(S * (3.4 + 0.5 * noise1(t * 8, 4)));
  g.emb.forEach((sp, i) => { const life = 1.8, age = (t + hash(i, 11) * life) % life, k = age / life; sp.position.set(at[0] + (hash(i, 12) - 0.5) * S * spread + age * 0.7 + Math.sin(t * 3 + i) * 0.2, at[1] + S * 0.7 + age * S * 1.3, at[2] + (hash(i, 13) - 0.5) * S * spread); sp.scale.setScalar((0.12 * (1 - k) + 0.02) * S / 3); });
  return <><primitive object={g.grp} />{smoke && <Smoke at={[at[0], at[1] + S * 1.1, at[2]]} t={t} scale={S * 0.5} dark={0.88} rise={2.8} n={50} seed={seed + 5} />}</>;
};

// ------------------------------------------------------------------ explosion (seen from a distance)
/** t = seconds since ignition. scale ~ metres of the fireball radius at full size (Brescia: ~25). Non-graphic.
 *  0-0.15 s white flash, fireball 0-1.4 s, stem + mushroom cap rising 0.6-8 s, debris 0-3 s, shock/dust ring 0-3 s, glow lingers.
 *  Use explosionLight(t) for the orange relight (Atmos fireLight) and explosionFlash(t) for a white flash. */
export const explosionFlash = (t: number) => (t < 0 ? 0 : t < 0.15 ? 1 : Math.max(0, 1 - (t - 0.15) * 3));
export const explosionLight = (t: number) => (t < 0 ? 0 : 900 * (t < 0.3 ? t / 0.3 : Math.exp(-(t - 0.3) * 0.9)) + 60);
export const Explosion: React.FC<{at: V3; t: number; scale?: number; seed?: number; ring?: number}> = ({at, t, scale = 30, seed = 4, ring = 1}) => {
  const NF = 46, NS = 150, ND = 90, NR = 160;
  const g = useMemo(() => {
    const grp = new THREE.Group(), ico = withColor(new THREE.IcosahedronGeometry(0.5, 1));
    const fire = new THREE.InstancedMesh(ico, new THREE.MeshBasicMaterial({vertexColors: true, fog: false, toneMapped: false}), NF);
    const smoke = new THREE.InstancedMesh(ico, smokeMat(), NS), dust = new THREE.InstancedMesh(ico, smokeMat(), NR);
    const deb = new THREE.InstancedMesh(withColor(new THREE.BoxGeometry(1, 1, 1)), toon('debris', {color: '#ffffff', ink: '#1a1418'}), ND);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({color: new THREE.Color('#fff8e8').multiplyScalar(3), transparent: true, fog: false, toneMapped: false}));
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({color: '#fff4e0', transparent: true, depthWrite: false, fog: false}));
    const glow = new THREE.Sprite(add('#ff9a40', 1)), glow2 = new THREE.Sprite(add('#ffd890', 1));
    grp.add(fire, smoke, dust, deb, fxLayer(flash), fxLayer(ringM), fxLayer(glow), fxLayer(glow2)); grp.traverse((o) => { o.frustumCulled = false; (o as any).castShadow = false; });
    return {grp, fire, smoke, dust, deb, flash, ringM, glow, glow2};
  }, []);
  const S = scale, o = new THREE.Object3D(), c = new THREE.Color(), [X, Y, Z] = at, on = t >= 0;
  g.grp.visible = on; if (!on) return <primitive object={g.grp} />;
  // flash sphere
  const fm = g.flash.material as THREE.MeshBasicMaterial; fm.opacity = explosionFlash(t); g.flash.scale.setScalar(S * (0.4 + Math.min(1, t / 0.2) * 1.0)); g.flash.position.set(X, Y + S * 0.4, Z); g.flash.visible = fm.opacity > 0.01;
  // fireball: blooms 0-0.6, rises, cools orange -> red -> dark by 2.5 s
  for (let i = 0; i < NF; i++) { const a = hash(i, seed) * Math.PI * 2, el = hash(i, seed + 1) * 1.2, k = ss(0, 0.6, t), r = S * (0.25 + 0.75 * k) * (0.4 + 0.6 * hash(i, seed + 2)), up = Math.max(0, t - 0.3) * S * 0.12;
    o.position.set(X + Math.cos(a) * Math.cos(el) * r * 0.8, Y + S * 0.35 + Math.sin(el) * r * 0.8 + up, Z + Math.sin(a) * Math.cos(el) * r * 0.8); const s = S * (0.35 + 0.35 * hash(i, seed + 3)) * (0.4 + k) * (1 - ss(1.4, 2.6, t) * 0.7); o.scale.setScalar(s); o.updateMatrix(); g.fire.setMatrixAt(i, o.matrix);
    const cool = ss(0.2, 2.2, t + hash(i, seed + 4) * 0.4); c.set('#fff2b0').lerp(new THREE.Color('#ff8a2a'), ss(0, 0.5, cool)).lerp(new THREE.Color('#c2401a'), ss(0.4, 0.8, cool)).lerp(new THREE.Color('#3a2020'), ss(0.8, 1, cool)).multiplyScalar(1.6 - cool); g.fire.setColorAt(i, c); }
  g.fire.instanceMatrix.needsUpdate = true; if (g.fire.instanceColor) g.fire.instanceColor.needsUpdate = true;
  // stem + mushroom cap (smoke): stem puffs along the column, cap puffs in a rolling torus on top
  const capY = Y + S * (0.6 + 2.6 * ss(0.3, 6, t)), capR = S * (0.4 + 1.1 * ss(0.4, 6, t));
  for (let i = 0; i < NS; i++) { const stem = i < NS * 0.4, h = hash(i, seed + 5), a = hash(i, seed + 6) * Math.PI * 2, born = h * 0.6 + 0.15;
    if (t < born) { o.scale.setScalar(0); o.updateMatrix(); g.smoke.setMatrixAt(i, o.matrix); continue; }
    if (stem) { const y = Y + (capY - Y) * hash(i, seed + 7), w = S * (0.25 + 0.2 * (y - Y) / Math.max(1, capY - Y)); o.position.set(X + Math.cos(a) * w * 0.6, y, Z + Math.sin(a) * w * 0.6); o.scale.setScalar(S * (0.35 + 0.25 * h) * ss(born, born + 0.8, t)); }
    else { const roll = t * 0.6 + h * 6, rr = capR * (0.75 + 0.35 * Math.cos(roll)); o.position.set(X + Math.cos(a) * rr, capY + Math.sin(roll) * S * 0.35 + 0.2 * S, Z + Math.sin(a) * rr); o.scale.setScalar(S * (0.45 + 0.4 * h) * ss(born, born + 1.0, t) * (0.8 + 0.4 * ss(0, 8, t))); }
    o.rotation.set(h * 5, a, 0); o.updateMatrix(); g.smoke.setMatrixAt(i, o.matrix);
    const glowK = Math.max(0, 1 - ss(0.5, 3, t)) * (stem ? 0.6 : 1) * (1 - (o.position.y - Y) / (S * 4)); c.set(stem ? '#b08878' : '#d0a898').lerp(new THREE.Color('#8a5a50'), h * 0.4).lerp(new THREE.Color('#ff9a50'), cl(glowK) * 0.7); g.smoke.setColorAt(i, c); }
  g.smoke.instanceMatrix.needsUpdate = true; if (g.smoke.instanceColor) g.smoke.instanceColor.needsUpdate = true;
  // debris: chunky ballistic blocks (stone, tile, beam)
  for (let i = 0; i < ND; i++) { const a = hash(i, seed + 8) * Math.PI * 2, v = S * (0.6 + 1.4 * hash(i, seed + 9)), el = 0.5 + hash(i, seed + 10) * 0.9, tt = Math.min(t, 3.2);
    const y = Y + S * 0.3 + v * Math.sin(el) * tt - 4.9 * tt * tt * (S / 25), gy = groundH(X + Math.cos(a) * v * Math.cos(el) * tt, Z + Math.sin(a) * v * Math.cos(el) * tt);
    o.position.set(X + Math.cos(a) * v * Math.cos(el) * tt, Math.max(gy + 0.3, y), Z + Math.sin(a) * v * Math.cos(el) * tt); o.rotation.set(tt * 5 * hash(i, 1), tt * 4, tt * 3 * hash(i, 2)); const s = S * 0.04 * (0.5 + hash(i, seed + 11)); o.scale.set(s, s * 0.6, s * 0.8); o.updateMatrix(); g.deb.setMatrixAt(i, o.matrix);
    g.deb.setColorAt(i, c.set(['#c8b8a0', '#c86a40', '#7a5236', '#a89a88'][i % 4])); }
  g.deb.instanceMatrix.needsUpdate = true; if (g.deb.instanceColor) g.deb.instanceColor.needsUpdate = true;
  // shock ring (white, fast) + dust skirt rolling outward along the ground (reaches ~ S*12 m by 3 s)
  const rr = S * (0.5 + 11 * ss(0, 3.2, t) * ring); const rm = g.ringM.material as THREE.MeshBasicMaterial; rm.opacity = 0.7 * (1 - ss(0.2, 1.6, t)); g.ringM.position.set(X, Y + S * 0.3, Z); g.ringM.scale.set(S * (0.6 + 5 * ss(0, 1.2, t)), S * 2, S * (0.6 + 5 * ss(0, 1.2, t)));
  for (let i = 0; i < NR; i++) { const a = (i / NR) * Math.PI * 2 + hash(i, seed + 12) * 0.1, r = rr * (0.9 + 0.15 * hash(i, seed + 13)), x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r;
    o.position.set(x, groundH(x, z) + S * 0.15, z); o.scale.setScalar(S * (0.1 + 0.12 * hash(i, seed + 14)) * (0.4 + 0.8 * ss(0, 2, t)) * (1 - 0.6 * ss(2.5, 6, t))); o.updateMatrix(); g.dust.setMatrixAt(i, o.matrix); g.dust.setColorAt(i, c.set('#c8b090').lerp(new THREE.Color('#8a7a70'), hash(i, 3))); }
  g.dust.instanceMatrix.needsUpdate = true; if (g.dust.instanceColor) g.dust.instanceColor.needsUpdate = true;
  // lingering glow at the base
  g.glow.position.set(X, Y + S * 0.3, Z); g.glow.scale.setScalar(S * (5 * ss(0, 0.4, t) * (0.5 + 0.5 * Math.exp(-t * 0.4)) + 1.5)); (g.glow.material as THREE.SpriteMaterial).opacity = 0.9 * Math.exp(-t * 0.25);
  g.glow2.position.set(X, Y + S * 0.5, Z); g.glow2.scale.setScalar(S * 3 * explosionFlash(t) + 0.01);
  return <primitive object={g.grp} />;
};

// ------------------------------------------------------------------ small FX
/** 4-point glint star (on the rod tip / the wire) - pulses over 0.6 s from t = 0 */
export const Glint: React.FC<{at: V3; t: number; size?: number; color?: string}> = ({at, t, size = 0.6, color = '#fff6d8'}) => {
  const g = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.translate(64, 64);
    for (const r of [0, Math.PI / 2]) { x.save(); x.rotate(r); const gr = x.createLinearGradient(-64, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.beginPath(); x.moveTo(-64, 0); x.lineTo(0, -5); x.lineTo(64, 0); x.lineTo(0, 5); x.closePath(); x.fill(); x.restore(); }
    const rg = x.createRadialGradient(0, 0, 0, 0, 0, 20); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = rg; x.fillRect(-20, -20, 40, 40);
    const tx = new THREE.CanvasTexture(c); const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tx, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false})); s.frustumCulled = false; s.renderOrder = 20; return fxLayer(s); }, [color]);
  const k = t < 0 ? 0 : t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.45);
  g.visible = k > 0.01; g.position.set(...at); g.scale.setScalar(size * k); (g.material as THREE.SpriteMaterial).rotation = t * 1.2;
  return <primitive object={g} />;
};
/** soft volumetric light shaft from `from` (sky) to `to` (target): additive, fades at the silhouette (view-angle falloff),
 *  toward the sky end and just above the target; no hard edge. On the FX layer (never inked). width = radius at the target */
export const Sunbeam: React.FC<{from: V3; to: V3; width?: number; opacity?: number; color?: string}> = ({from, to, width = 8, opacity = 0.25, color = '#ffe0a0'}) => {
  const g = useMemo(() => {
    const mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: {uCol: {value: new THREE.Color(color)}, uOp: {value: opacity}},
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = -mv.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uCol; uniform float uOp; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float e = abs(dot(normalize(vN), normalize(vV))); float a = pow(e, 1.3) * smoothstep(1.0, 0.3, vY) * smoothstep(0.0, 0.1, vY) * uOp * 1.8; gl_FragColor = vec4(uCol * a, a); }'});
    const geo = new THREE.CylinderGeometry(0.45, 1, 1, 32, 1, true), me = new THREE.Mesh(geo, mat); me.frustumCulled = false; me.renderOrder = 15; return fxLayer(me); }, []);
  const m = g.material as THREE.ShaderMaterial; m.uniforms.uCol.value.set(color); m.uniforms.uOp.value = opacity;
  const a = V(from), b = V(to), d = a.clone().sub(b), len = d.length(); g.position.copy(a).add(b).multiplyScalar(0.5); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.scale.set(width, len, width);
  return <primitive object={g} />;
};
/** classic cartoon water drop: round bottom, soft point on top, translucent blue, white highlight, ink outline.
 *  r = radius of the round part; t (s) drives a slight wobble; squash 0..1 flattens it (landing / rolling on a tile) */
const DROP = (() => { const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) { const ph = -Math.PI / 2 + (i / 12) * (Math.PI * 0.72); pts.push(new THREE.Vector2(Math.cos(ph), Math.sin(ph))); }
  const s0 = pts[pts.length - 1]; for (let i = 1; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(s0.x * (1 - t) * (1 - t * 0.35), s0.y + (2.0 - s0.y) * t - 0.25 * Math.sin(t * Math.PI) * 0)); }
  pts[pts.length - 1].x = 1e-3; pts[0].x = 1e-3; return new THREE.LatheGeometry(pts, 24); })();
export const Raindrop: React.FC<{at: V3; r?: number; squash?: number; t?: number}> = ({at, r = 0.05, squash = 0, t = 0}) => {
  const g = useMemo(() => {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(withColor(DROP), toon('drop', {color: '#7ec4ee', ink: '#173a5c', transparent: true, opacity: 0.82, emissive: new THREE.Color('#123a58')}));
    const hull = new THREE.Mesh(hullOf(DROP), inkMat('#173a5c', 1.4));
    const hl = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({color: '#ffffff'})); hl.position.set(-0.42, 0.25, 0.62); hl.scale.set(0.18, 0.3, 0.12);
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({color: '#ffffff'})); hl2.position.set(-0.2, -0.45, 0.85); hl2.scale.set(0.08, 0.08, 0.05);
    grp.add(hull, body, hl, hl2); grp.traverse((o) => (o.frustumCulled = false)); return grp; }, []);
  const w = Math.sin(t * 9) * 0.06, w2 = Math.sin(t * 6.3 + 1) * 0.08;
  g.position.set(...at); g.rotation.set(w2 * 0.6, 0, w * 1.5); g.scale.set(r * (1 + squash * 0.35 + w), r * (1 - squash * 0.4 - w), r * (1 + squash * 0.35 + w * 0.5));
  return <primitive object={g} />;
};
/** water running down a path (gutter -> pipe -> spout): beads stream along it, a splash + puddle ring at the end. rate 0..1 */
export const WaterFlow: React.FC<{path: V3[]; t: number; rate?: number; speed?: number}> = ({path, t, rate = 1, speed = 1.6}) => {
  const N = 70;
  const g = useMemo(() => { const m = new THREE.InstancedMesh(withColor(new THREE.SphereGeometry(0.5, 8, 6)), toon('flow', {color: '#8ac8ee', ink: '#1a3a5a', emissive: new THREE.Color('#183a50')}), N); m.frustumCulled = false; const sp = new THREE.InstancedMesh(withColor(new THREE.SphereGeometry(0.5, 6, 5)), toon('flow', {}), 24); sp.frustumCulled = false; const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: ringTex(), transparent: true, depthWrite: false, color: '#dff0ff'})); return {m, sp, ring}; }, []);
  const {L} = pathLen(path), o = new THREE.Object3D(), end = V(path[path.length - 1]);
  let k = 0; for (let i = 0; i < N * rate; i++) { const u = ((t * speed / L + i / N) % 1); const p = pathAt(path, u); o.position.copy(p); o.scale.setScalar(0.06 + 0.03 * hash(i, 2)); o.updateMatrix(); g.m.setMatrixAt(k++, o.matrix); }
  g.m.count = k; g.m.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < 24; i++) { const per = 0.5, u = ((t + hash(i, 4) * per) % per) / per, a = hash(i, 5) * Math.PI * 2, v = 0.6 + hash(i, 6) * 0.8; o.position.set(end.x + Math.cos(a) * v * u * 0.5, end.y + 0.02 + Math.max(0, 1.6 * u - 2.5 * u * u) * 0.5, end.z + Math.sin(a) * v * u * 0.5); o.scale.setScalar(0.04 * (1 - u) * rate); o.updateMatrix(); g.sp.setMatrixAt(i, o.matrix); }
  g.sp.instanceMatrix.needsUpdate = true;
  g.ring.position.set(end.x, end.y + 0.02, end.z); const ru = (t * 2) % 1; g.ring.scale.setScalar(0.2 + ru * 0.8); (g.ring.material as THREE.MeshBasicMaterial).opacity = (1 - ru) * rate;
  return <><primitive object={g.m} /><primitive object={g.sp} /><primitive object={g.ring} /></>;
};
/** foreground smoke wipe glued to the camera: k = 0 covers the frame, 1 = cleared (slides off sideways) */
export const SmokeWipe: React.FC<{k: number; t: number; color?: string}> = ({k, t, color = '#cfc4bc'}) => {
  const {camera} = useThree();
  const g = useMemo(() => { const grp = new THREE.Group(); for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex(), color, transparent: true, depthTest: false, depthWrite: false, fog: false})); s.renderOrder = 30; grp.add(s); } grp.traverse((o) => (o.frustumCulled = false)); return fxLayer(grp); }, [color]);
  g.position.copy(camera.position); g.quaternion.copy(camera.quaternion);
  g.children.forEach((s, i) => { const x = (hash(i, 1) - 0.5) * 2.2 + (hash(i, 4) < 0.5 ? -1 : 1) * k * 3.5, y = (hash(i, 2) - 0.5) * 3.2; s.position.set(x + Math.sin(t * 0.5 + i) * 0.1, y, -1.6); s.scale.setScalar(2.2 + hash(i, 3)); ((s as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.95 * (1 - k); });
  g.visible = k < 0.999;
  return <primitive object={g} />;
};
/** distant horizon flicker: a small far bolt + a cloud glow (only far away - never near the town) */
export const DistantFlicker: React.FC<{at: V3; t: number; seed?: number}> = ({at, t, seed = 9}) => {
  const sp = useMemo(() => { const s = new THREE.Sprite(add('#9ab8ff', 0.8)); s.frustumCulled = false; return fxLayer(s); }, []);
  const lv = boltLevel(t); sp.visible = lv > 0.01; sp.position.set(at[0], at[1] + 110, at[2]); sp.scale.set(260 * lv + 0.01, 160 * lv + 0.01, 1);
  return <><Bolt from={[at[0], at[1] + 120, at[2]]} to={at} t={t} seed={seed} width={2.4} branches={4} /><primitive object={sp} /></>;
};
