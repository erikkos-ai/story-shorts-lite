// STORMTOWN hero location dressing: the barn yard, the muddy lane past it, the kitchen garden across the lane.
// Ground = drawn dirt path + yard patch + ruts + puddles over the grass terrain, with hundreds of instanced tufts, stones
// and flowers. Props: well, cart, haystack, coop + chickens, beehives, walnut tree, ladder to the ridge, woodpile,
// washing line, garden rows, fences with a gate on the path. World coordinates (barn plateau y = BY).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Builder, G, RNG, instanced, type Inst} from './ink';
import {mats, type Mats} from './mats';
import {BARN, BY, ROD} from './layout';
import {crate, barrel, pot, cart, washing, lantern} from './town';
import type {V3} from '../../core/clock';

const PI = Math.PI;
const hw = BARN.w / 2, hd = BARN.d / 2, EX = BARN.x + hw, SZ = BARN.z + hd;   // east gable x, south wall z (world)
/** the yard path: lane gate -> east doors (world xz) */
export const YARD_PATH: [number, number][] = [[341.5, -4.2], [341.0, -6.0], [339.6, -8.0], [338.0, -10.0], [336.6, -11.6]];
const inPath = (x: number, z: number, w = 1.1) => YARD_PATH.some(([px, pz], i) => i > 0 && segD(x, z, YARD_PATH[i - 1], [px, pz]) < w);
const segD = (x: number, z: number, a: [number, number], b: [number, number]) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
/** flat polygon decal on the plateau (dirt / mud), y lift avoids z-fight */
function decal(b: Builder, mat: THREE.Material, pts: [number, number][], y: number, col?: string) {
  const sh = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? sh.lineTo(x, -z) : sh.moveTo(x, -z))); sh.closePath();
  const g = new THREE.ShapeGeometry(sh, 8).rotateX(-PI / 2); b.add(g, mat, [0, y, 0], [1, 1, 1], [0, 0, 0], col);
}
const blob = (cx: number, cz: number, rx: number, rz: number, r: () => number, n = 14): [number, number][] => Array.from({length: n}, (_, i) => { const a = (i / n) * PI * 2, k = 0.75 + r() * 0.4; return [cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]; });
function ribbon(b: Builder, mat: THREE.Material, path: [number, number][], w: number, y: number, col?: string) {
  const pts: THREE.Vector2[] = [], L: [number, number][] = [], R: [number, number][] = [];
  for (let i = 0; i < path.length; i++) { const p = path[i], q = path[Math.min(path.length - 1, i + 1)], o = path[Math.max(0, i - 1)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1; const nx = -dz / l, nz = dx / l, ww = w * (0.85 + 0.3 * Math.sin(i * 1.7)); L.push([p[0] + nx * ww / 2, p[1] + nz * ww / 2]); R.push([p[0] - nx * ww / 2, p[1] - nz * ww / 2]); }
  decal(b, mat, [...L, ...R.reverse()], y, col); void pts;
}
function well(b: Builder, m: Mats, p: V3) {
  b.push(p);
  b.add(G.cyl8, m.ashlar, [0, 0.45, 0], [1.7, 0.9, 1.7], undefined, '#c8b898'); b.add(G.cyl8, m.stone, [0, 0.95, 0], [1.85, 0.12, 1.85]); b.cyl(m.water, [0, 0.88, 0], 0.68, 0.02, '#3a5a70');
  for (const s of [-1, 1]) b.box(m.beam, [s * 0.75, 1.6, 0], [0.14, 1.4, 0.14]);
  b.cyl(m.beam, [0, 2.0, 0], 0.08, 1.7, undefined, 'cyl8', [0, 0, PI / 2]); b.tube(m.iron, [0.85, 2.0, 0], [1.05, 2.0, 0], 0.025); b.tube(m.iron, [1.05, 2.0, 0], [1.05, 1.75, 0.0], 0.025);
  b.add(G.prism, m.roof, [0, 2.35, 0], [1.4, 0.6, 2.0], [0, PI / 2, 0], '#e8c0a8'); b.tube(m.rope, [0, 2.0, 0], [0, 1.25, 0], 0.015);
  b.add(G.pot, m.wood, [0, 1.12, 0], [0.26, 0.24, 0.26], undefined, '#9a7048'); b.cyl(m.iron, [0, 1.2, 0], 0.135, 0.02);
  b.add(G.pot, m.wood, [0.95, 0.15, 0.5], [0.3, 0.3, 0.3], undefined, '#9a7048');
  b.pop();
}
function tree(b: Builder, m: Mats, p: V3, r: () => number, s = 1) {
  b.push(p, 0, s);
  b.tube(m.beam, [0, 0, 0], [0.2, 2.4, 0.1], 0.32, '#6a5040'); b.tube(m.beam, [0.2, 2.4, 0.1], [-1.4, 4.0, 0.4], 0.18, '#6a5040'); b.tube(m.beam, [0.2, 2.4, 0.1], [1.5, 4.2, -0.5], 0.2, '#6a5040'); b.tube(m.beam, [0.2, 2.4, 0.1], [0.3, 4.8, 1.2], 0.16, '#6a5040');
  for (let i = 0; i < 26; i++) { const a = r() * PI * 2, rr = r() * 2.6, h = 3.6 + r() * 2.4; b.sph(m.leaf, [Math.cos(a) * rr, h, Math.sin(a) * rr], 1.3 + r() * 0.9, ['#4e7a36', '#5a8a3a', '#3e6a2e', '#6a9a42'][i % 4], true); }
  b.pop();
}
function coop(b: Builder, m: Mats, p: V3, ry: number) {
  b.push(p, ry); b.box(m.wood, [0, 0.75, 0], [1.4, 0.9, 1.0], undefined, '#b88a5a'); for (const [x, z] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) b.box(m.beam, [x, 0.15, z], [0.08, 0.3, 0.08]);
  b.add(G.prism, m.roof, [0, 1.2, 0], [1.2, 0.45, 1.6], [0, PI / 2, 0], '#e8c0a8'); b.box(m.win, [0, 0.62, 0.51], [0.35, 0.4, 0.02], undefined, '#3a2a20'); b.box(m.wood, [0, 0.25, 0.85], [0.3, 0.04, 0.9], [0.5, 0, 0]); b.pop();
}
function chicken(b: Builder, m: Mats, x: number, z: number, a: number, white: boolean) {
  const c = white ? '#f2efe6' : '#b8683a'; b.sph(m.plain, [x, BY + 0.22, z], [0.32, 0.28, 0.38], c, true); b.sph(m.plain, [x + Math.sin(a) * 0.17, BY + 0.42, z + Math.cos(a) * 0.17], 0.15, c, true);
  b.sph(m.plain, [x + Math.sin(a) * 0.18, BY + 0.53, z + Math.cos(a) * 0.18], 0.06, '#d8342a', true); b.add(G.cone, m.plain, [x + Math.sin(a) * 0.27, BY + 0.42, z + Math.cos(a) * 0.27], [0.04, 0.08, 0.04], [PI / 2, a, 0], '#f2b030');
  b.tube(m.plain, [x - Math.sin(a) * 0.15, BY + 0.28, z - Math.cos(a) * 0.15], [x - Math.sin(a) * 0.25, BY + 0.42, z - Math.cos(a) * 0.25], 0.05, white ? '#e8e0d0' : '#2a3a2a');
}
function fenceLine(b: Builder, m: Mats, a: [number, number], c: [number, number], skip?: [number, number]) {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(L / 2.2)), ang = Math.atan2(c[1] - a[1], c[0] - a[0]);
  for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t; if (skip && Math.hypot(x - skip[0], z - skip[1]) < 1.3) continue; b.box(m.beam, [x, BY + 0.6, z], [0.13, 1.25, 0.13], [0, -ang, 0.02 * Math.sin(i * 3)]);
    if (i < n) { const x2 = a[0] + (c[0] - a[0]) * (t + 1 / n), z2 = a[1] + (c[1] - a[1]) * (t + 1 / n), mx = (x + x2) / 2, mz = (z + z2) / 2; if (skip && Math.hypot(mx - skip[0], mz - skip[1]) < 1.3) continue; for (const y of [0.45, 0.95]) b.box(m.wood, [mx, BY + y, mz], [L / n, 0.1, 0.05], [0, -ang, 0.03 * Math.sin(i + y)], '#b08a5e'); } }
}

export function buildYard() {
  const m = mats(), b = new Builder(), r = RNG(2024), tufts: Inst[] = [], stones: Inst[] = [], flowers: Inst[] = [], cabbage: Inst[] = [];
  // ---- ground: muddy lane with ruts, the yard patch in front of the doors, the path, mud by the west gable ----
  const lane: [number, number][] = []; for (let x = 292; x <= 366; x += 4) lane.push([x, Math.sin(x * 0.05) * 0.4]);
  ribbon(b, m.dirt, lane, 7.4, BY + 0.015, '#c4b4a4');
  ribbon(b, m.grass, lane, 1.1, BY + 0.03, '#b8c890');
  for (const zo of [-1.25, 1.25]) ribbon(b, m.dirt, lane.map(([x, z]) => [x, z + zo] as [number, number]), 0.55, BY + 0.025, '#9a8676');
  decal(b, m.dirt, blob(340.5, -10.0, 4.6, 3.6, r, 18), BY + 0.016, '#ccbca8');
  ribbon(b, m.dirt, YARD_PATH, 1.9, BY + 0.022, '#b0a090');
  decal(b, m.dirt, blob(322.5, -10.5, 3.2, 4.2, r), BY + 0.016, '#bcac9c');
  for (const [x, z, s] of [[338.5, -9.6, 0.9], [341.0, -5.6, 0.7], [312, 1.2, 1.4], [326, -1.4, 1.1], [350, 1.6, 1.0], [333, 2.2, 0.8], [344.2, -9.0, 0.5], [303, -0.8, 1.2]] as V3[]) {
    const w = blob(x, z, s * 1.2, s * 0.7, r, 12), d = blob(x, z, s * 1.5, s * 0.95, r, 12); if (x > 336 && x < 345 && z < -5) continue;   // none in front of the barn door (read as flat blue polygons in close shots)
    decal(b, m.water, w, BY + 0.03, '#5e7280'); decal(b, m.dirt, d, BY + 0.027, '#7a6a5e'); }
  // scatter: tufts (clusters of blades), stones, flowers -- avoiding the path / lane / building footprints
  const blocked = (x: number, z: number) => inPath(x, z) || (Math.abs(z) < 4.2 && Math.abs(z - Math.sin(x * 0.05) * 0.4) > 0.5 && x > 292) || (x > BARN.x - hw - 0.4 && x < EX + 0.4 && z > BARN.z - hd - 0.4 && z < SZ + 0.4);
  for (let i = 0; i < 900; i++) { const x = 296 + r() * 62, z = -16 + r() * 34; if (blocked(x, z)) continue; const edge = Math.abs(Math.abs(z) - 4.5) < 0.8 || Math.abs(z - (BARN.z - hd)) < 0.6 || Math.abs(z - SZ) < 0.6; if (!edge && r() < 0.45) continue;
    const s = 0.5 + r() * 0.8, c = ['#6a9a3a', '#7aa848', '#5a8a32', '#98b050', '#a8a858'][Math.floor(r() * 5)]; for (let k = 0; k < 4; k++) tufts.push({p: [x + (r() - 0.5) * 0.25, BY + 0.12 * s, z + (r() - 0.5) * 0.25], s: [0.06 * s, 0.32 * s * (0.7 + r() * 0.6), 0.06 * s], r: [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7], c}); }
  for (let i = 0; i < 520; i++) { const x = 294 + r() * 66, z = -15 + r() * 30, s = 0.05 + r() * r() * 0.28; if (s > 0.15 && inPath(x, z, 0.7)) continue; stones.push({p: [x, BY + s * 0.25, z], s: [s * 1.3, s * 0.6, s], r: [0, r() * 3, 0], c: ['#c8b8a0', '#a89a88', '#d8ccb8', '#8a8078'][Math.floor(r() * 4)]}); }
  for (let i = 0; i < 160; i++) { const x = 296 + r() * 62, z = -16 + r() * 34; if (blocked(x, z) || r() < 0.3) continue; flowers.push({p: [x, BY + 0.2 + r() * 0.1, z], s: [0.09, 0.09, 0.09], c: ['#f2f0e8', '#f2c040', '#d8342a', '#b88ad8'][Math.floor(r() * 4)]}); }
  // ---- fences: lane north edge (gate gap on the path), yard east side, garden south of the lane ----
  fenceLine(b, m, [303.5, -4.8], [348, -4.8], [341.6, -4.8]); fenceLine(b, m, [348, -4.8], [348, -15]); fenceLine(b, m, [305, 4.9], [352, 4.9], [330, 4.9]); fenceLine(b, m, [352, 4.9], [352, 15]);
  b.push([342.8, BY, -4.8], 0.9); for (const y of [0.35, 0.8, 1.2]) b.box(m.wood, [-0.6, y, 0], [1.2, 0.1, 0.05], undefined, '#a07850'); b.box(m.wood, [-0.6, 0.78, 0], [1.3, 0.1, 0.05], [0, 0, 0.6], '#a07850'); b.pop();
  b.box(m.beam, [340.4, BY + 0.8, -4.8], [0.18, 1.6, 0.18]); b.box(m.beam, [342.8, BY + 0.8, -4.8], [0.18, 1.6, 0.18]);
  // ---- props ----
  well(b, m, [345.0, BY, -8.4]);
  cart(b, m, [347.2, BY, -1.8], 0.25);
  b.push([345.6, BY, -13.0]); b.add(G.cone, m.hay, [0, 1.5, 0], [3.2, 3.0, 3.2]); b.cyl(m.hay, [0, 0.35, 0], 1.6, 0.7); b.tube(m.beam, [0, 0, 0], [0, 3.6, 0], 0.06); b.pop();
  for (let i = 0; i < 8; i++) b.sph(m.hay, [337.4 + r() * 1.5, BY + 0.15 + r() * 0.2, -14.2 + r() * 1.0], [0.8, 0.35, 0.6]);
  coop(b, m, [337.5, BY, -6.3], -0.4);
  for (let i = 0; i < 9; i++) { const x = 337 + r() * 6, z = -9.5 + r() * 4; if (inPath(x, z, 0.4)) continue; chicken(b, m, x, z, r() * 6.28, r() < 0.5); }
  for (let i = 0; i < 3; i++) { const x = 353 + i * 1.2, z = -11 + (i % 2) * 0.6; b.box(m.wood, [x, BY + 0.3, z], [0.7, 0.6, 0.7], undefined, '#a07850'); b.add(G.cone, m.hay, [x, BY + 0.95, z], [0.8, 0.8, 0.8]); }
  tree(b, m, [352.5, BY, -7.5], r, 1.1); tree(b, m, [318, BY, 9.5], r, 0.9);
  // ladder up to the eave (inventor climbs to the rod), against the south wall near the rod
  { const lx = ROD.x + 0.3, z0 = SZ + 1.3, z1 = SZ + 0.25, y1 = BARN.eaveH + 0.25; for (const dx of [-0.25, 0.25]) b.tube(m.beam, [lx + dx, BY, z0], [lx + dx, BY + y1, z1], 0.035, '#b08a5e'); for (let k = 1; k < 12; k++) { const t = k / 12; b.tube(m.beam, [lx - 0.25, BY + y1 * t, z0 + (z1 - z0) * t], [lx + 0.25, BY + y1 * t, z0 + (z1 - z0) * t], 0.022, '#b08a5e'); } }
  for (let i = 0; i < 30; i++) b.cyl(m.woodD, [EX + 0.5 + (i % 5) * 0.0, BY + 0.12 + Math.floor(i / 10) * 0.22, BARN.z - 3.0 + (i % 10) * 0.22], 0.11, 0.9, ['#b88a5a', '#a07848', '#c89a68'][i % 3], 'cyl8', [0, 0, PI / 2]);
  b.box(m.roofFlat, [EX + 0.6, BY + 0.85, BARN.z - 2.0], [1.2, 0.06, 2.6], [0, 0, -0.25], '#7a5a40');
  washing(b, m, [EX + 0.1, BY + 2.9, BARN.z + 2.6], [351.6, BY + 3.2, -5.6], r);
  b.cyl(m.woodD, [EX + 0.7, BY + 0.25, BARN.z + 2.0], 0.22, 0.5); b.cyl(m.woodD, [EX + 1.4, BY + 0.22, BARN.z + 2.5], 0.2, 0.44);
  barrel(b, m, [EX - 0.4, BY, SZ + 0.6], 0.95, false, 0.4); b.cyl(m.water, [EX - 0.4, BY + 0.93, SZ + 0.6], 0.33, 0.02);   // rain butt
  crate(b, m, [344, BY, -11.6], 0.6, 0.3, '#d8342a', r); crate(b, m, [344.6, BY, -12.2], 0.55, -0.2, '#f2c040', r); pot(b, m, [EX + 0.5, BY, BARN.z - 1.9], 0.9, '#d8342a', r); pot(b, m, [EX + 0.5, BY, BARN.z + 1.9], 0.8, '#f2f0e8', r);
  b.tube(m.beam, [347.6, BY, -9.5], [347.7, BY + 1.7, -9.3], 0.03); b.box(m.iron, [347.7, BY + 1.75, -9.1], [0.05, 0.08, 0.7], [0.4, 0, 0]);   // scythe on the fence
  // kitchen garden across the lane: cabbage rows, bean poles, a scarecrow
  for (let row = 0; row < 6; row++) for (let k = 0; k < 14; k++) { const x = 322 + k * 1.1 + (row % 2) * 0.5, z = 6.6 + row * 1.25; cabbage.push({p: [x, BY + 0.18, z], s: [0.5, 0.36, 0.5], c: row % 3 === 2 ? '#a8c060' : '#6a9a4a'}); }
  decal(b, m.dirt, [[321, 6], [338, 6], [338, 14.2], [321, 14.2]], BY + 0.016, '#9a8070');
  for (let k = 0; k < 8; k++) for (const dz of [0, 0.8]) b.tube(m.beam, [339.6 + k * 0.9, BY, 7 + dz], [339.6 + k * 0.9 + 0.05, BY + 2.0, 7.4], 0.025, '#a08060');
  for (let k = 0; k < 16; k++) b.sph(m.leaf, [339.6 + (k % 8) * 0.9, BY + 1.0 + Math.floor(k / 8) * 0.6, 7.4], [0.5, 0.6, 0.5], '#5a8a3a', true);
  b.push([346.5, BY, 10.5], 0.4); b.tube(m.beam, [0, 0, 0], [0, 2.0, 0], 0.05); b.tube(m.beam, [-0.8, 1.5, 0], [0.8, 1.5, 0], 0.04); b.box(m.cloth, [0, 1.35, 0], [0.7, 0.8, 0.25], undefined, '#7a4a8a'); b.sph(m.hay, [0, 2.1, 0], 0.32); b.add(G.cone, m.hay, [0, 2.4, 0], [0.7, 0.35, 0.7]); b.pop();
  lantern(b, m, [EX + 0.45, BY + 2.95, BARN.z + 1.8], 0.9); b.tube(m.iron, [EX, BY + 3.3, BARN.z + 1.8], [EX + 0.45, BY + 3.3, BARN.z + 1.8], 0.025);
  const g = b.build();
  g.add(instanced(G.cone, m.leaf, tufts, false)); g.add(instanced(G.sphLo, m.stone, stones)); g.add(instanced(G.sphLo, m.plain, flowers, false)); g.add(instanced(G.sphLo, m.leaf, cabbage));
  return g;
}
export const Yard: React.FC = () => { const g = useMemo(() => buildYard(), []); return <primitive object={g} />; };
