// STORMTOWN static town: square, 17 house facades, church + campanile (bell chamber, bells, wet rope, cutaway),
// crypt with the gunpowder, market, fountain, dressing, background city, hills/vineyards/cypresses.
// Everything static is merged by material (Builder) and built once per variant (normal / aftermath / cut).
import React, {useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import {LAYER_FX} from '../../look/post';
import * as THREE from 'three';
import {Builder, G, BARREL, RNG, toon, instanced, type Inst} from './ink';
import {mats, type Mats} from './mats';
import * as T from './tex';
import {HOUSES, CHURCH, TOWER, CRYPT, CELLAR, SPIRE, BY, slopeY, ROPE_XZ, BELL_PIVOT, TOWER_CEIL, type HouseSpec} from './layout';
import type {V3} from '../../core/clock';

const PI = Math.PI;
const SHUT = ['#3f7a5a', '#6a4a2e', '#5a7a8a', '#3a5a4a', '#8a5a3a', '#4a6a7a'];
const signMat = (t: [string, string, string, string?]) => toon('sign' + t.join('|'), {map: T.signTex(t[0], t[1], t[2], t[3]), ink: '#1e1418'});

// ---------------------------------------------------------------- small props
export function lantern(b: Builder, m: Mats, p: V3, s = 1) {
  b.box(m.iron, [p[0], p[1] + 0.36 * s, p[2]], [0.3 * s, 0.05 * s, 0.3 * s]);
  b.add(G.cone4, m.iron, [p[0], p[1] + 0.48 * s, p[2]], [0.32 * s, 0.2 * s, 0.32 * s]);
  b.box(m.lampGlass, [p[0], p[1] + 0.12 * s, p[2]], [0.22 * s, 0.42 * s, 0.22 * s]);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(m.iron, [p[0] + dx * 0.12 * s, p[1] + 0.12 * s, p[2] + dz * 0.12 * s], [0.03 * s, 0.46 * s, 0.03 * s]);
  b.box(m.iron, [p[0], p[1] - 0.12 * s, p[2]], [0.28 * s, 0.05 * s, 0.28 * s]);
}
export function pot(b: Builder, m: Mats, p: V3, s = 1, flower = '#d8342a', r = RNG(1)) {
  b.add(G.pot, m.terracotta, [p[0], p[1] + 0.22 * s, p[2]], [0.5 * s, 0.44 * s, 0.5 * s]);
  b.cyl(m.terracotta, [p[0], p[1] + 0.45 * s, p[2]], 0.27 * s, 0.06 * s);
  for (let i = 0; i < 5; i++) b.sph(m.leaf, [p[0] + (r() - 0.5) * 0.35 * s, p[1] + (0.55 + r() * 0.25) * s, p[2] + (r() - 0.5) * 0.35 * s], 0.3 * s, ['#5a8a3a', '#4a7a32', '#6a9a42'][i % 3], true);
  for (let i = 0; i < 6; i++) b.sph(m.plain, [p[0] + (r() - 0.5) * 0.4 * s, p[1] + (0.68 + r() * 0.2) * s, p[2] + (r() - 0.5) * 0.4 * s], 0.09 * s, flower, true);
}
export function lemonTree(b: Builder, m: Mats, p: V3, r = RNG(3)) {
  b.add(G.pot, m.terracotta, [p[0], p[1] + 0.35, p[2]], [0.8, 0.7, 0.8]);
  b.tube(m.beam, [p[0], 0.6, p[2]], [p[0], 1.6, p[2]], 0.05);
  for (let i = 0; i < 7; i++) b.sph(m.leaf, [p[0] + (r() - 0.5) * 0.7, 1.75 + r() * 0.5, p[2] + (r() - 0.5) * 0.7], 0.55, ['#3e6a2e', '#4e7a36', '#5a8a3a'][i % 3], true);
  for (let i = 0; i < 9; i++) { r(); r(); }   // (no lemons: small yellow balls read as stray dots)
}
export function crate(b: Builder, m: Mats, p: V3, s = 0.6, ry = 0, fill?: string, r = RNG(5)) {
  b.push(p, ry);
  b.box(m.wood, [0, s * 0.35, 0], [s, s * 0.7, s * 0.8]);
  for (const x of [-1, 1]) b.box(m.woodD, [x * s * 0.48, s * 0.35, 0], [s * 0.06, s * 0.72, s * 0.82]);
  if (fill) for (let i = 0; i < 9; i++) b.sph(m.plain, [((i % 3) - 1) * s * 0.28, s * 0.72 + r() * 0.04, (Math.floor(i / 3) - 1) * s * 0.22], s * 0.27, fill, true);
  b.pop();
}
export function barrel(b: Builder, m: Mats, p: V3, s = 1, lying = false, ry = 0, stencil = false) {
  b.add(BARREL, stencil ? m.barrelP : m.barrel, [p[0], p[1] + (lying ? 0.4 * s : 0.5 * s), p[2]], [0.8 * s, s, 0.8 * s], lying ? [0, ry, PI / 2] : [0, ry, 0]);
}
function sack(b: Builder, m: Mats, p: V3, r: () => number) { b.sph(m.plain, [p[0], p[1] + 0.3, p[2]], [0.5, 0.62, 0.42], ['#e9d6a8', '#d8c090', '#f2e3c0'][Math.floor(r() * 3)]); b.sph(m.plain, [p[0], p[1] + 0.66, p[2]], [0.18, 0.14, 0.16], '#c8b080'); }
function bench(b: Builder, m: Mats, p: V3, ry: number) { b.push(p, ry); b.box(m.stone, [0, 0.45, 0], [1.8, 0.12, 0.5]); for (const x of [-0.7, 0.7]) b.box(m.ashlarD, [x, 0.2, 0], [0.25, 0.4, 0.4]); b.pop(); }
export function cart(b: Builder, m: Mats, p: V3, ry: number, hay = true) {
  b.push(p, ry);
  b.box(m.wood, [0, 0.85, 0], [2.0, 0.12, 1.3]); for (const z of [-0.65, 0.65]) b.box(m.woodD, [0, 1.1, z], [2.0, 0.4, 0.06]); b.box(m.woodD, [-1.0, 1.1, 0], [0.06, 0.4, 1.3]);
  for (const z of [-0.78, 0.78]) { b.add(G.torus, m.woodD, [0.1, 0.6, z], [1.2, 1.2, 2.2]); b.cyl(m.iron, [0.1, 0.6, z], 0.1, 0.16, undefined, 'cyl', [PI / 2, 0, 0]); for (let k = 0; k < 6; k++) { const a = (k / 6) * PI; b.box(m.woodD, [0.1, 0.6, z], [1.1, 0.06, 0.05], [0, 0, a]); } }
  for (const z of [-0.45, 0.45]) b.tube(m.woodD, [1.0, 0.9, z], [2.4, 0.45, z], 0.05);
  if (hay) for (let i = 0; i < 6; i++) b.sph(m.hay, [-0.6 + (i % 3) * 0.6, 1.3 + Math.floor(i / 3) * 0.2, (i % 2 - 0.5) * 0.5], [0.9, 0.6, 0.8]);
  b.pop();
}
/** washing line between a and b with clothes */
export function washing(b: Builder, m: Mats, a: V3, c: V3, r: () => number) {
  const n = 12, pts: V3[] = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - Math.sin(t * PI) * 0.6, a[2] + (c[2] - a[2]) * t]); }
  b.line(m.iron, pts, 0.012, '#d8d0c0');
  const cols = ['#f2efe6', '#c8432a', '#3a6aa8', '#f2d48a', '#ffffff', '#8aa86a', '#e9a0a0'];
  for (let i = 1; i < n; i += 1) { if (r() < 0.25) continue; const P = pts[i], w = 0.35 + r() * 0.4, h = 0.45 + r() * 0.5, dir = Math.atan2(c[2] - a[2], c[0] - a[0]);
    b.box(m.cloth, [P[0], P[1] - h / 2 - 0.02, P[2]], [w, h, 0.02], [0, -dir, (r() - 0.5) * 0.08], cols[Math.floor(r() * cols.length)]); }
}

// ---------------------------------------------------------------- house
function windowAt(b: Builder, m: Mats, x: number, y: number, z: number, w: number, h: number, shut: string, closed: boolean, lit: boolean, box: boolean, r: () => number) {
  b.box(lit ? m.winLit : m.win, [x, y, z + 0.01], [w, h, 0.04], undefined, lit ? '#ffffff' : '#ffffff');
  b.box(m.trim, [x, y + h / 2 + 0.12, z + 0.06], [w + 0.4, 0.22, 0.14]);              // lintel
  b.box(m.trim, [x, y - h / 2 - 0.06, z + 0.1], [w + 0.34, 0.1, 0.22]);               // sill
  for (const s of [-1, 1]) b.box(m.trim, [x + s * (w / 2 + 0.06), y, z + 0.05], [0.12, h + 0.1, 0.1]);
  if (closed) { for (const s of [-1, 1]) b.box(m.shutter, [x + s * w / 4, y, z + 0.09], [w / 2, h, 0.05], undefined, shut); }
  else for (const s of [-1, 1]) b.box(m.shutter, [x + s * (w * 0.75 + 0.14), y, z + 0.06], [w / 2, h, 0.05], undefined, shut);
  if (box) { b.box(m.wood, [x, y - h / 2 - 0.2, z + 0.25], [w + 0.1, 0.22, 0.25], undefined, '#8a5a3a'); for (let i = 0; i < 5; i++) b.sph(m.leaf, [x - w / 2 + 0.1 + i * (w / 4), y - h / 2 - 0.02, z + 0.28], 0.2, '#4e7a36', true); for (let i = 0; i < 6; i++) b.sph(m.plain, [x - w / 2 + r() * w, y - h / 2 + 0.06, z + 0.3 + (r() - 0.5) * 0.1], 0.08, ['#d8342a', '#e85a8a', '#f2f0e8'][i % 3], true); }
}
export function house(b: Builder, m: Mats, h: HouseSpec, opt: {lit?: boolean} = {}) {
  const r = RNG(h.seed * 97 + 3), {w, d, fl} = h, H = fl * 3.2 + 0.4, fz = d / 2, shut = SHUT[h.seed % SHUT.length], roofH = 1.5 + r() * 0.7;
  b.push([h.x, h.y ?? 0, h.z], h.ry);
  b.box(m.stucco, [0, (H - 1.5) / 2, 0], [w, H + 1.5, d], undefined, h.col);
  b.box(m.ashlarD, [0, -0.35, 0], [w + 0.14, 2.3, d + 0.14]);
  for (let i = 1; i < fl; i++) b.box(m.trim, [0, 3.2 * i + 0.25, 0], [w + 0.12, 0.16, d + 0.12]);
  for (const s of [-1, 1]) for (let y = 0.95, k = 0; y < H - 0.3; y += 0.46, k++) b.box(m.stone, [s * (w / 2 - (k % 2 ? 0.16 : 0.24)), y, fz + 0.02], [k % 2 ? 0.34 : 0.5, 0.4, 0.08]);
  b.box(m.trim, [0, H + 0.08, 0], [w + 0.5, 0.2, d + 0.5]); b.box(m.trim, [0, H - 0.1, 0], [w + 0.3, 0.18, d + 0.3]);
  // roof (two slabs, ridge along local x) + gable fill + ridge cap
  const a = Math.atan2(roofH, d / 2 + 0.5), L = Math.hypot(d / 2 + 0.5, roofH);
  b.add(G.prism, m.stucco, [0, H + 0.18, 0], [d, roofH * (d / 2) / (d / 2 + 0.5), w], [0, PI / 2, 0], h.col);
  const rc = ROOFC[h.seed % ROOFC.length];
  for (const s of [-1, 1]) b.box(m.roof, [0, H + 0.2 + roofH / 2, s * (d / 4 + 0.25)], [w + 0.7, 0.16, L], [s * a, 0, 0], rc);
  b.tube(m.roofFlat, [-w / 2 - 0.35, H + 0.27 + roofH, 0], [w / 2 + 0.35, H + 0.27 + roofH, 0], 0.13, rc);
  if (h.seed % 2) { const c2 = -(r() - 0.5) * w * 0.6; b.box(m.stucco, [c2, H + roofH * 0.7, d * 0.15], [0.5, 1.9, 0.5], undefined, h.col); b.box(m.roofFlat, [c2, H + roofH * 0.7 + 1.0, d * 0.15], [0.72, 0.12, 0.72], undefined, rc); }
  const cx = (r() - 0.5) * w * 0.5; b.box(m.stucco, [cx, H + roofH * 0.8, -d * 0.2], [0.6, 2.2, 0.6], undefined, h.col); b.box(m.trim, [cx, H + roofH * 0.8 + 1.15, -d * 0.2], [0.8, 0.12, 0.8]); b.add(G.prism, m.roofFlat, [cx, H + roofH * 0.8 + 1.2, -d * 0.2], [0.75, 0.3, 0.75]);
  // gutter + downpipe on the front eave (the everyday "slide for water")
  const ey = H + 0.12, ez = fz + 0.62;
  b.add(G.halfCyl, m.terracotta, [0, ey, ez], [w + 0.6, 0.2, 0.2], [0, PI / 2, PI], '#b8b0a8');
  const px = (h.seed % 2 ? 1 : -1) * (w / 2 - 0.35);
  b.tube(m.iron, [px, ey, ez], [px, ey - 0.4, fz + 0.12], 0.06, '#8a8a90'); b.tube(m.iron, [px, ey - 0.4, fz + 0.12], [px, 0.3, fz + 0.12], 0.06, '#8a8a90'); b.tube(m.iron, [px, 0.3, fz + 0.12], [px, 0.08, fz + 0.4], 0.06, '#8a8a90');
  // windows on the upper floors
  const n = Math.max(2, Math.floor(w / 2.2)), xs = Array.from({length: n}, (_, i) => -w / 2 + (i + 0.5) * (w / n));
  for (let f = 1; f < fl; f++) xs.forEach((x, i) => {
    const balc = h.balc && f === 1 && i === Math.floor(n / 2) && n > 1;
    const wh = balc ? 2.2 : 1.45, y = 3.2 * f + (balc ? 1.35 : 1.55);
    windowAt(b, m, x, y, fz, 0.9, wh, shut, r() < 0.22, !!opt.lit && r() < 0.4, !balc && r() < 0.3, r);
    if (balc) { b.box(m.stone, [x, 3.2 * f + 0.2, fz + 0.45], [2.0, 0.16, 0.9]); for (let k = 0; k < 3; k++) b.box(m.stone, [x - 0.8 + k * 0.8, 3.2 * f + 0.02, fz + 0.3], [0.14, 0.22, 0.5]);
      for (let k = 0; k <= 12; k++) b.tube(m.iron, [x - 0.95 + k * 0.158, 3.2 * f + 0.28, fz + 0.86], [x - 0.95 + k * 0.158, 3.2 * f + 1.2, fz + 0.86], 0.016);
      for (const s of [-1, 1]) for (let k = 0; k <= 4; k++) b.tube(m.iron, [x + s * 0.97, 3.2 * f + 0.28, fz + 0.05 + k * 0.2], [x + s * 0.97, 3.2 * f + 1.2, fz + 0.05 + k * 0.2], 0.016);
      b.tube(m.iron, [x - 1, 3.2 * f + 1.22, fz + 0.88], [x + 1, 3.2 * f + 1.22, fz + 0.88], 0.03); b.tube(m.iron, [x - 1, 3.2 * f + 0.32, fz + 0.88], [x + 1, 3.2 * f + 0.32, fz + 0.88], 0.025);
      pot(b, m, [x - 0.6, 3.2 * f + 0.28, fz + 0.5], 0.7, '#d8342a', r); pot(b, m, [x + 0.55, 3.2 * f + 0.28, fz + 0.55], 0.6, '#f2f0e8', r); }
  });
  // side walls: one shuttered window per upper floor
  for (const sd of [-1, 1]) { b.push([sd * w / 2, 0, 0], sd * PI / 2); for (let f = 1; f < fl; f++) windowAt(b, m, 0, 3.2 * f + 1.55, 0, 0.8, 1.35, shut, r() < 0.4, !!opt.lit && r() < 0.3, false, r); b.pop(); }
  // ground floor
  const dx = h.shop === 'door' ? 0 : (h.seed % 2 ? -w * 0.22 : w * 0.22);
  if (h.shop === 'arch') {
    for (const x of [-w * 0.27, w * 0.27]) { b.box(m.win, [x, 1.25, fz + 0.01], [1.9, 2.5, 0.04]); b.add(G.halfCyl, m.win, [x, 2.5, fz + 0.01], [1.9, 0.04, 1.9], [PI / 2, 0, 0]);
      b.add(G.arch, m.stone, [x, 2.5, fz + 0.06], [2.1, 2.1, 1.6]); for (const s of [-1, 1]) b.box(m.stone, [x + s * 1.02, 1.25, fz + 0.06], [0.22, 2.5, 0.16]);
      crate(b, m, [x - 0.4, 0, fz + 0.6], 0.6, 0.2, ['#d8342a', '#f2c040', '#7aa04a', '#e8a030'][h.seed % 4], r); crate(b, m, [x + 0.35, 0, fz + 0.55], 0.55, -0.15, ['#7aa04a', '#d8342a', '#f2992a'][h.seed % 3], r); }
    b.box(m.door, [0, 1.25, fz + 0.03], [1.0, 2.5, 0.06]);
  } else {
    b.box(h.seed % 3 ? m.door : m.doorG, [dx, 1.35, fz + 0.03], [1.3, 2.7, 0.06]);
    b.box(m.stone, [dx, 2.8, fz + 0.07], [1.7, 0.24, 0.14]); for (const s of [-1, 1]) b.box(m.stone, [dx + s * 0.75, 1.4, fz + 0.06], [0.2, 2.8, 0.12]);
    b.box(m.stone, [dx, 0.08, fz + 0.35], [1.6, 0.16, 0.5]);
    for (const x of xs.filter((x) => Math.abs(x - dx) > 1.3)) windowAt(b, m, x, 1.6, fz, 1.3, 1.6, shut, false, !!opt.lit && r() < 0.5, false, r);
  }
  if (h.shop === 'awning') {
    const aw = {R: m.canvasR, G: m.canvasG, B: m.canvasB, Y: m.canvasY}[h.aw ?? 'R'];
    b.box(aw, [0, 2.75, fz + 0.75], [w - 0.6, 0.05, 1.6], [0.38, 0, 0]); b.box(aw, [0, 2.42, fz + 1.52], [w - 0.6, 0.3, 0.03]);
    for (const s of [-1, 1]) b.tube(m.iron, [s * (w / 2 - 0.35), 3.05, fz + 0.05], [s * (w / 2 - 0.35), 2.45, fz + 1.5], 0.025);
    for (let i = 0; i < 3; i++) crate(b, m, [-w / 2 + 1.2 + i * 0.75, 0, fz + 0.9], 0.6, (r() - 0.5) * 0.3, ['#d8342a', '#f2c040', '#7aa04a', '#8a4a9a', '#f2992a'][(h.seed + i) % 5], r);
  }
  if (h.sign) { const sm = signMat(h.sign); b.box(sm, [0, 3.2 * (fl > 1 ? 1 : 0.9) - 0.32, fz + 0.1], [Math.min(w - 1.2, 3.6), 0.78, 0.08]); }
  // lantern bracket + pots by the door
  const lx = -px * 0.92; b.tube(m.iron, [lx, 2.9, fz], [lx, 2.9, fz + 0.55], 0.025); b.tube(m.iron, [lx, 2.6, fz], [lx, 2.9, fz + 0.4], 0.02); lantern(b, m, [lx, 2.55, fz + 0.55], 0.9);
  if (r() < 0.7) pot(b, m, [dx + 1.0, 0, fz + 0.4], 0.8, ['#d8342a', '#e85a8a', '#f2f0e8'][h.seed % 3], r);
  if (r() < 0.5) barrel(b, m, [dx - 1.1, 0, fz + 0.45], 0.8, false, r() * 3);
  b.pop();
}
/** a ruined house (aftermath): broken walls with jagged tops, charred beams, rubble spilling out */
export function ruin(b: Builder, m: Mats, h: HouseSpec, rub: Inst[]) {
  const r = RNG(h.seed * 13 + 1), {w, d} = h, fz = d / 2, hy = h.y ?? 0;
  b.push([h.x, hy, h.z], h.ry);
  b.box(m.ashlarD, [0, -0.6, 0], [w + 0.1, 1.6, d + 0.1], undefined, '#8a8078');
  const segs = 7; for (let i = 0; i < segs; i++) { const x = -w / 2 + (i + 0.5) * (w / segs), ht = 0.6 + r() * (i === 0 || i === segs - 1 ? 4.5 : 2.4); b.box(m.stucco, [x, ht / 2, fz - 0.25], [w / segs + 0.02, ht, 0.5], [0, 0, (r() - 0.5) * 0.04], new THREE.Color(h.col).multiplyScalar(0.62).getStyle()); }
  for (const s of [-1, 1]) { const ht = 1 + r() * 3.5; b.box(m.stucco, [s * (w / 2 - 0.25), ht / 2, 0], [0.5, ht, d], undefined, new THREE.Color(h.col).multiplyScalar(0.55).getStyle()); }
  for (let i = 0; i < 6; i++) { const a: V3 = [(r() - 0.5) * w, 0.3, (r() - 0.5) * d], len = 2 + r() * 3, ang = r() * 6.28, el = 0.2 + r() * 0.7; b.tube(m.charred, a, [a[0] + Math.cos(ang) * len * Math.cos(el), a[1] + len * Math.sin(el) * 0.5, a[2] + Math.sin(ang) * len * Math.cos(el)], 0.14, '#ffffff', true); }
  b.pop();
  const c = Math.cos(h.ry), s = Math.sin(h.ry);
  for (let i = 0; i < 90; i++) { const lx = (r() - 0.5) * w * 1.1, lz = (r() - 0.5) * d + r() * r() * 3.5, ht = Math.max(0, 1.8 * (1 - (Math.abs(lx) / w + Math.abs(lz) / d))) * r(); const sz = 0.25 + r() * 0.6;
    rub.push({p: [h.x + lx * c + lz * s, hy + ht + sz * 0.3, h.z - lx * s + lz * c], s: [sz, sz * 0.7, sz * 0.9], r: [r() * 3, r() * 3, r() * 3], c: r() < 0.45 ? new THREE.Color(h.col).multiplyScalar(0.7).getStyle() : r() < 0.5 ? '#8a8078' : '#b85a36'}); }
}

// ---------------------------------------------------------------- church + campanile
const bellProfile = (() => { const o: [number, number][] = [[0.0, 1.0], [0.2, 1.0], [0.3, 0.96], [0.34, 0.85], [0.36, 0.6], [0.42, 0.35], [0.52, 0.14], [0.6, 0.03], [0.6, 0.0], [0.5, 0.02], [0.42, 0.12], [0.33, 0.35], [0.28, 0.6], [0.26, 0.85], [0.0, 0.9]]; return new THREE.LatheGeometry(o.reverse().map(([x, y]) => new THREE.Vector2(x, y - 1)), 24); })();
export const BELL_GEO = bellProfile;
export function church(b: Builder, m: Mats, opt: {ruined?: boolean; section?: boolean} = {}) {
  const {x, zFront: zf, w, len, wallH, faceH, podium: pd} = CHURCH, zc = zf - len / 2;
  if (opt.ruined) {
    const r = RNG(77);
    for (let i = 0; i < 9; i++) { const ht = 1 + r() * 6; b.box(m.ashlar, [x - w / 2 + 0.4, ht / 2, zf - 1 - i * 2.2], [0.8, ht, 2.2], [0, 0, (r() - 0.5) * 0.06], '#a89a88'); const h2 = 0.6 + r() * 3; b.box(m.ashlar, [x + w / 2 - 0.4, h2 / 2, zf - 1 - i * 2.2], [0.8, h2, 2.2], undefined, '#a89a88'); }
    for (let i = 0; i < 6; i++) { const ht = 2 + r() * 9; b.box(m.ashlar, [x - w / 2 + (i + 0.5) * (w / 6), ht / 2, zf - 0.5], [w / 6, ht, 1], [0, 0, (r() - 0.5) * 0.05], '#b0a290'); }
    for (let i = 0; i < 3; i++) b.box(m.stone, [x, 0.12 + i * 0.24, zf + 2.4 - i * 0.7], [w - 1 - i * 0.6, 0.24, 1.6], undefined, '#9a9088');
    b.box(m.soot, [x, 0.05, zc], [w - 1, 0.1, len - 1], undefined, '#ffffff');
    return;
  }
  // facade screen
  b.box(m.ashlar, [x, faceH / 2, zf - 0.5], [w + 0.6, faceH, 1.0]);
  for (const s of [-1, -0.33, 0.33, 1]) b.box(m.stone, [x + s * (w / 2 - 0.2), faceH / 2 - 1.2, zf + 0.05], [0.7, faceH - 2.4, 0.2]);
  b.box(m.stone, [x, 6.9, zf + 0.12], [w + 0.9, 0.5, 0.36]); b.box(m.stone, [x, faceH - 2.3, zf + 0.12], [w + 0.9, 0.5, 0.36]);
  b.add(G.prism, m.stone, [x, faceH - 2.1, zf - 0.3], [w + 1.0, 3.6, 1.4]); b.add(G.prism, m.ashlar, [x, faceH - 1.7, zf - 0.25], [w - 1.2, 2.7, 1.42]);
  b.tube(m.iron, [x, faceH + 1.4, zf - 0.3], [x, faceH + 3.0, zf - 0.3], 0.07); b.tube(m.iron, [x - 0.5, faceH + 2.5, zf - 0.3], [x + 0.5, faceH + 2.5, zf - 0.3], 0.06);
  for (const s of [-1, 1]) { b.add(G.cone, m.stone, [x + s * (w / 2 + 0.1), faceH - 1.4, zf - 0.3], [0.7, 1.4, 0.7]); b.sph(m.stone, [x + s * (w / 2 + 0.1), faceH - 0.55, zf - 0.3], 0.35); }
  b.add(G.cyl24, m.rose, [x, 10.8, zf + 0.02], [3.2, 0.1, 3.2], [PI / 2, 0, 0]); b.add(G.torus, m.stone, [x, 10.8, zf + 0.06], [3.5, 3.5, 2.5]);
  b.box(toon('frieze', {map: T.signTex('D · O · M · SANCTO NAZARIO', '#cbbb9c', '#5a3a2a', undefined, 1024, 128), ink: '#3a2c3a'}), [x, 7.75, zf + 0.06], [w - 1.5, 0.75, 0.08]);
  // podium + steps + doors (doors stand on the podium)
  b.box(m.stone, [x, pd / 2, zf + 0.7], [w + 0.6, pd, 1.4]);
  for (let i = 0; i < 3; i++) b.box(m.stone, [x, 0.12 + i * 0.24, zf + 2.9 - i * 0.6], [w - 1 - i * 0.6, 0.24 + i * 0.0, 1.4]);
  b.box(m.churchDoor, [x, pd + 2.4, zf + 0.04], [2.8, 4.8, 0.1]); b.add(G.halfCyl, m.win, [x, pd + 4.8, zf + 0.03], [2.8, 0.06, 2.8], [PI / 2, 0, 0], '#ffffff');
  b.add(G.arch, m.stone, [x, pd + 4.8, zf + 0.12], [3.4, 3.4, 2.4]); for (const s of [-1, 1]) b.box(m.stone, [x + s * 1.62, pd + 2.4, zf + 0.12], [0.36, 4.8, 0.3]);
  b.box(m.stone, [x, pd + 5.0 + 1.75, zf + 0.25], [4.4, 0.3, 0.5]); b.add(G.prism, m.stone, [x, pd + 6.9, zf + 0.25], [4.4, 1.0, 0.5]);
  for (const s of [-1, 1]) { b.box(m.churchDoor, [x + s * 4, pd + 1.6, zf + 0.04], [1.4, 3.2, 0.1]); b.add(G.arch, m.stone, [x + s * 4, pd + 3.2, zf + 0.1], [1.8, 1.8, 2.0]); b.add(G.halfCyl, m.win, [x + s * 4, pd + 3.2, zf + 0.03], [1.4, 0.06, 1.4], [PI / 2, 0, 0]); }
  // nave (in section mode the east wall is left out so the vault cutaway reads)
  if (!opt.section) {   // hollow nave (walls + raised floor) so the powder vault below reads from inside
    for (const sx of [-1, 1]) b.box(m.ashlar, [x + sx * (w / 2 - 0.3), wallH / 2, zc], [0.6, wallH, len]);
    b.box(m.ashlar, [x, wallH / 2, zf - len + 0.3], [w, wallH, 0.6]); b.box(m.stone, [x, CRYPT.crown + 0.25, zc], [w - 0.4, 0.3, len - 0.4]); b.box(m.ashlar, [x, wallH - 0.2, zc], [w, 0.4, len]); }
  else { b.box(m.ashlar, [x - w / 2 + 0.4, wallH / 2, zc], [0.8, wallH, len]); b.box(m.ashlar, [x + w / 2 - 0.4, wallH / 2, zf - 3.2], [0.8, wallH, 6.4]); b.box(m.stone, [x, CRYPT.crown + 0.2, zc], [w, 0.4, len]); }
  for (const sx of [-1, 1]) if (!(opt.section && sx > 0)) b.box(m.ashlarD, [x + sx * (w / 2 - 0.4), 0.45, zc], [0.92, 0.9, len + 0.1]);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { if (opt.section && s > 0 && i > 0) continue; const z = zf - 2.5 - i * 4; b.box(m.ashlarD, [x + s * (w / 2 + 0.3), 3.5, z], [0.6, 7, 0.9]); b.add(G.prism, m.ashlarD, [x + s * (w / 2 + 0.3), 7, z], [0.6, 0.8, 0.9], [0, PI / 2, 0]);
    if (i < 4) { b.box(m.win, [x + s * (w / 2 + 0.02), 7, z - 2], [0.04, 3.2, 1.2]); b.add(G.halfCyl, m.win, [x + s * (w / 2 + 0.02), 8.6, z - 2], [1.2, 0.04, 1.2], [PI / 2, PI / 2, 0]); } }
  const ra = Math.atan2(3.6, w / 2 + 0.6), rl = Math.hypot(w / 2 + 0.6, 3.6);
  for (const s of [-1, 1]) if (!(opt.section && s > 0)) b.box(m.roof, [x + s * (w / 4 + 0.3), wallH + 1.9, zc - 0.5], [rl, 0.2, len + 0.2], [0, 0, -s * ra], undefined, true);
  if (!opt.section) b.add(G.prism, m.ashlar, [x, wallH, zc - 0.5], [w, 3.6, len - 1]);
  b.tube(m.roofFlat, [x, wallH + 3.75, zf - 1], [x, wallH + 3.75, zf - len - 0.2], 0.16);
  b.add(new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1, false, PI / 2, PI), m.ashlar, [x, 4.5, zf - len], [w - 2, 9, w - 2]);
  b.add(new THREE.ConeGeometry(0.5, 1, 20, 1, false, PI / 2, PI), m.roofFlat, [x, 10.2, zf - len], [w - 1.4, 2.6, w - 1.4]);
  // barred cellar window at grade on the east flank (the vault's window toward the barn)
  const wz = (CRYPT.z0 + CRYPT.z1) / 2 + 2.5;
  if (!opt.section) { b.box(m.win, [x + w / 2 + 0.01, 0.55, wz], [0.04, 0.6, 1.0], undefined, '#3a3040'); b.box(m.stone, [x + w / 2 + 0.06, 0.92, wz], [0.14, 0.14, 1.3]); b.box(m.stone, [x + w / 2 + 0.12, 0.2, wz], [0.26, 0.1, 1.3]); }
  for (let k = 0; k < 5; k++) b.tube(m.iron, [x + w / 2 + 0.08, 0.25, wz - 0.4 + k * 0.2], [x + w / 2 + 0.08, 0.85, wz - 0.4 + k * 0.2], 0.022);
  b.tube(m.iron, [x + w / 2 + 0.08, 0.55, wz - 0.5], [x + w / 2 + 0.08, 0.55, wz + 0.5], 0.02);
  // cellar bulkhead: stone kerb, two sloped iron-banded doors, steps visible at the head
  const {x: cx, z: cz} = CELLAR;
  b.box(m.stone, [cx, 0.25, cz], [1.9, 0.5, 2.6]); b.box(m.ashlarD, [cx + 0.9, 0.7, cz], [0.3, 1.4, 2.7]);
  for (const s of [-1, 1]) { b.box(m.churchDoor, [cx - 0.1, 0.78, cz + s * 0.6], [1.75, 0.08, 1.15], [0, 0, 0.28], '#c8a880'); for (const dx of [-0.55, 0.05, 0.6]) b.box(m.iron, [cx - 0.1 + dx, 0.78 + 0.28 * dx + 0.05, cz + s * 0.6], [0.09, 0.03, 1.12], [0, 0, 0.28]); b.sph(m.iron, [cx - 0.1, 0.84, cz + s * 0.12], 0.07); }
  b.box(m.stone, [cx - 1.2, 0.08, cz], [0.6, 0.16, 2.4]);
}
const WOOD_SPIRE = {intact: 'spire', burnt: 'spireBurnt', rebuilt: 'spireNew'} as const;
export type SpireState = keyof typeof WOOD_SPIRE;
/** campanile. front=false drops the front shaft wall above the arch (cutaway). spire: intact | burnt | rebuilt (scaffold + new rod + wire) */
export function tower(b: Builder, m: Mats, opt: {front?: boolean; ruined?: boolean; spire?: SpireState} = {}) {
  const {x, z, s} = TOWER, H = TOWER.shaftH, hs = s / 2, t = 0.5, sp = opt.spire ?? 'intact';
  if (opt.ruined) { const r = RNG(5); for (const [dx, dz, w2, d2] of [[0, -hs + t / 2, s, t], [-hs + t / 2, 0, t, s], [hs - t / 2, 0, t, s]] as const) { const ht = 3 + r() * 6; b.box(m.ashlarD, [x + dx, ht / 2, z + dz], [w2, ht, d2], undefined, '#9a8a78'); } return; }
  b.box(m.ashlarD, [x, H / 2, z - hs + t / 2], [s, H, t]);
  for (const sx of [-1, 1]) b.box(m.ashlarD, [x + sx * (hs - t / 2), H / 2, z], [t, H, s - 2 * t]);
  for (const sx of [-1, 1]) b.box(m.ashlarD, [x + sx * (hs - 0.7), 2.3, z + hs - t / 2], [1.4, 4.6, t]);
  b.add(G.arch, m.stone, [x, 3.3, z + hs + 0.02], [2.75, 2.6, 2.4]);
  b.add(G.halfCyl, m.ashlarD, [x, 3.3, z + hs - t / 2], [2.6, t, 2.6], [PI / 2, 0, 0]);
  if (opt.front !== false) {
    b.box(m.ashlarD, [x, 4.6 + (H - 4.6) / 2, z + hs - t / 2], [s, H - 4.6, t]);
    b.add(G.cyl24, toon('clockface', {map: clockTex(), ink: '#241726'}), [x, 18, z + hs + 0.05], [2.4, 0.08, 2.4], [PI / 2, 0, 0]); b.add(G.torus, m.stone, [x, 18, z + hs + 0.08], [2.6, 2.6, 2]);
    for (const y of [9.5, 13.5]) { b.box(m.win, [x, y, z + hs + 0.01], [0.5, 1.4, 0.04]); b.add(G.arch, m.stone, [x, y + 0.7, z + hs + 0.04], [0.65, 0.65, 1]); }
  } else b.box(m.ashlarD, [x, 4.6 + 0.6, z + hs - t / 2], [s, 1.2, t]);
  // side slit windows (all states)
  for (const y of [8.5, 14.5, 20]) for (const sx of [-1, 1]) b.box(m.win, [x + sx * (hs + 0.01), y, z], [0.04, 1.2, 0.4]);
  // quoins + string courses
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) for (let y = 0.3, k = 0; y < H; y += 0.6, k++) if (opt.front !== false || sz < 0 || y < 5.8) b.box(m.stone, [x + sx * (hs + 0.09) - sx * (k % 2 ? 0.2 : 0.3), y, z + sz * (hs + 0.09) - sz * (k % 2 ? 0.3 : 0.2)], [k % 2 ? 0.44 : 0.64, 0.54, k % 2 ? 0.64 : 0.44]);
  for (const y of [6, 12, 16.4]) { if (opt.front !== false) b.box(m.stone, [x, y, z], [s + 0.24, 0.26, s + 0.24]); else { b.box(m.stone, [x, y, z - hs + 0.1], [s + 0.24, 0.26, 0.45]); for (const sx of [-1, 1]) b.box(m.stone, [x + sx * (hs + 0.02), y, z], [0.24, 0.26, s + 0.24]); } }
  // interior: low plank ceiling over the ringer (rope hole), higher decks, ladder, lantern, coiled spare rope
  const RX = ROPE_XZ[0] - x, RZ = ROPE_XZ[1] - z, ins = hs - t;
  for (const y of [TOWER_CEIL, 9, 16, H]) {
    b.box(m.woodD, [x + (-ins + (RX - 0.16)) / 2, y, z], [RX - 0.16 + ins, 0.16, 2 * ins]);
    b.box(m.woodD, [x + (RX + 0.16 + ins) / 2, y, z], [ins - RX - 0.16, 0.16, 2 * ins]);
    b.box(m.woodD, [x + RX, y, z + (-ins + RZ - 0.16) / 2], [0.32, 0.16, RZ - 0.16 + ins]); b.box(m.woodD, [x + RX, y, z + (RZ + 0.16 + ins) / 2], [0.32, 0.16, ins - RZ - 0.16]);
    for (let k = -2; k <= 2; k++) b.box(m.beam, [x + k * 0.9, y - 0.16, z], [0.16, 0.2, 2 * ins]);
  }
  for (let y = 0.4; y < H; y += 0.4) b.box(m.beam, [x - 1.6, y, z - hs + t + 0.25], [0.5, 0.05, 0.06]);
  for (const sx of [-1.85, -1.35]) b.box(m.beam, [x + sx, H / 2, z - hs + t + 0.25], [0.07, H, 0.08]);
  b.box(m.ashlarD, [x, -0.045, z], [s - 0.2, 0.11, s - 0.2], undefined, '#8a8892');   // top at +1 cm: no z-fight with the piazza cobbles
  b.tube(m.iron, [x - ins, 2.5, z + 0.8], [x - ins + 0.4, 2.5, z + 0.8], 0.03); lantern(b, m, [x - ins + 0.42, 2.2, z + 0.8], 1.0);
  b.add(G.torus, m.rope, [x - 1.3, 0.14, z - 1.2], [0.8, 0.8, 1.6], [PI / 2, 0, 0]); b.add(G.torus, m.rope, [x - 1.3, 0.24, z - 1.2], [0.7, 0.7, 1.6], [PI / 2, 0, 0]);
  barrel(b, m, [x + 1.4, 0, z - 1.4], 0.7); b.box(m.wood, [x - 1.4, 0.25, z + 0.3], [0.5, 0.5, 0.9]);
  // belfry: floor, piers, arches, balustrade, cornice
  const C = TOWER.chamberH, y0 = H;
  b.box(m.stone, [x, y0 + 0.15, z], [s + 0.4, 0.3, s + 0.4]);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(m.ashlarD, [x + sx * (hs - 0.4), y0 + C / 2, z + sz * (hs - 0.4)], [0.9, C, 0.9]);   // piers stand 5 cm proud of the bands: coplanar faces z-fought (black flicker)
  for (const side of [0, 1, 2, 3]) {
    const ang = (side * PI) / 2, ca = Math.cos(ang), sa = Math.sin(ang), P = (u: number, y: number, v: number): V3 => [x + u * ca + v * sa, y, z - u * sa + v * ca];
    b.add(G.box, m.stone, P(0, y0 + C / 2 - 0.4, hs - 0.25), [0.4, C - 1.6, 0.4], [0, ang, 0]);
    for (const u of [-1.15, 1.15]) b.add(G.arch, m.stone, P(u, y0 + C - 1.9, hs - 0.2), [1.9, 1.9, 2.5], [0, ang, 0]);
    b.add(G.box, m.ashlarD, P(0, y0 + C - 0.55, hs - 0.25), [s, 1.1, 0.5], [0, ang, 0]);
    b.add(G.box, m.stone, P(0, y0 + 0.75, hs - 0.15), [s - 1.8, 0.14, 0.4], [0, ang, 0]);
    for (let k = 0; k < 7; k++) b.add(G.cyl8, m.stone, P(-1.6 + k * 0.53, y0 + 0.5, hs - 0.15), [0.18, 0.5, 0.18], [0, ang, 0]);
  }
  b.box(m.stone, [x, y0 + C + 0.15, z], [s + 0.7, 0.3, s + 0.7]); b.box(m.stone, [x, y0 + C + 0.4, z], [s + 0.4, 0.2, s + 0.4]);
  // bell frame (bells themselves: <Bells/>)
  b.box(m.beam, [x, y0 + 4.05, z], [s - 0.3, 0.3, 0.32]); for (const sx of [-1, 1]) b.box(m.beam, [x + sx * (hs - 0.85), y0 + 2.1, z], [0.25, 3.9, 0.25]);
  b.box(m.beam, [x, y0 + 0.45, z], [s - 1.2, 0.3, 0.3]);
  // wooden spire roof
  const sy = SPIRE.base, sh = SPIRE.top - SPIRE.base, smat = (m as any)[WOOD_SPIRE[sp]] as THREE.Material;
  if (sp === 'burnt') {
    const r = RNG(31); b.add(new THREE.ConeGeometry(0.5 * Math.SQRT2, 1, 4, 1, true).rotateY(PI / 4), smat, [x, sy + sh * 0.3, z], [s * 0.86, sh * 0.6, s * 0.86], undefined, '#ffffff');
    for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2 + 0.2, rr = hs * 0.8; b.tube(m.soot, [x + Math.cos(a) * rr, sy, z + Math.sin(a) * rr], [x + Math.cos(a) * rr * 0.4 + (r() - 0.5), sy + 2 + r() * 4, z + Math.sin(a) * rr * 0.4 + (r() - 0.5)], 0.08, undefined, true); }
    b.tube(m.soot, [x, sy, z], [x + 0.6, sy + 6.5, z - 0.3], 0.15, undefined, true); b.box(m.iron, [x + 1.2, sy + 0.4, z + 1.5], [0.12, 2.0, 0.12], [0.3, 0, 1.2]); b.box(m.iron, [x + 1.2, sy + 0.5, z + 1.5], [1.1, 0.12, 0.12], [0.3, 0, 1.2]);
  } else {
    b.add(G.cone4, smat, [x, sy + sh / 2, z], [s * 0.86, sh, s * 0.86], undefined, '#ffffff');
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { b.box(m.stone, [x + sx * (hs - 0.3), sy + 0.3 - 0.4, z + sz * (hs - 0.3)], [0.5, 0.6, 0.5]); b.add(G.cone, m.stone, [x + sx * (hs - 0.3), sy + 0.6, z + sz * (hs - 0.3)], [0.45, 1.3, 0.45]); b.sph(m.gold, [x + sx * (hs - 0.3), sy + 1.35, z + sz * (hs - 0.3)], 0.18); }
    b.sph(m.gold, [x, SPIRE.top + 0.2, z], 0.6);
    b.box(m.iron, [x, SPIRE.top + 1.7, z], [0.18, 2.6, 0.18]); b.box(m.iron, [x, SPIRE.crossTop - 0.75, z], [1.6, 0.17, 0.17]);
  }
  // rebuilt: new timber only - no scaffold (it read as random dark sticks); the film mounts its own rod + wire
}
function clockTex() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#f2e6c8'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = '#241726'; g.lineWidth = 8; g.stroke();
  g.fillStyle = '#241726'; g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; g.fillText(n, 128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); });
  g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 50 * Math.cos(-2.6), 128 + 50 * Math.sin(-2.6)); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 80 * Math.cos(-0.5), 128 + 80 * Math.sin(-0.5)); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

// ---------------------------------------------------------------- powder vault
/** keg slots in fill order (bottom rows first, from the far wall toward the stairs): use <Kegs fill={0..1}/> */
export const KEG_SLOTS: {p: V3; r: V3}[] = (() => {
  const {x0, x1, z0, z1, floor: fy} = CRYPT, out: {p: V3; r: V3}[] = [], cx = (x0 + x1) / 2;
  for (let lv = 0; lv < 3; lv++) for (let k = 0; k < 8; k++) for (const side of [-1, 1]) for (let j = 0; j < 3 - lv; j++) {
    if (side > 0 && k > 5) continue;
    out.push({p: [(side < 0 ? x0 + 0.5 : x1 - 0.5) - side * (j * 0.82 + lv * 0.41), fy + 0.4 + lv * 0.7, z0 + 1.0 + k * 1.15], r: [PI / 2, 0, 0]});
  }
  for (let k = 0; k < 5; k++) for (const s of [-0.5, 0.5]) out.push({p: [cx + s, fy + 0.55, z0 + 1.6 + k * 1.4], r: [0, k * 1.3 + s, 0]});
  for (let k = 0; k < 4; k++) for (const s of [-0.5, 0.5]) out.push({p: [cx + s * 0.9, fy + 1.66, z0 + 1.6 + k * 1.4 + 0.2], r: [0, k * 0.7, 0]});
  return out;
})();
export function crypt(b: Builder, m: Mats, opt: {section?: boolean} = {}) {
  const {x0, x1, z0, z1, floor: fy, spring, crown} = CRYPT, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, L = z1 - z0, Hh = spring - fy;
  const vault = toon('vault', {map: T.ashlar('#8a8078'), uvm: 2, side: THREE.DoubleSide, ink: '#30243a', color: '#5e5658'});
  b.box(m.ashlar, [cx, fy - 0.2, cz], [W + 1, 0.4, L + 1], undefined, '#b8a890');
  const wz = cz + 2.5;
  b.box(m.ashlarD, [x0 - 0.3, fy + Hh / 2, cz], [0.6, Hh, L + 1]);
  // east wall with the window hole (y 0.25 .. 0.85, z wz +- 0.5)
  if (!opt.section) {
  b.box(m.ashlarD, [x1 + 0.3, (fy + 0.25) / 2, cz], [0.6, 0.25 - fy, L + 1]); b.box(m.ashlarD, [x1 + 0.3, (0.85 + spring) / 2, cz], [0.6, spring - 0.85, L + 1]);
  b.box(m.ashlarD, [x1 + 0.3, 0.55, (z0 - 0.5 + wz - 0.5) / 2], [0.6, 0.6, wz - 0.5 - z0 + 0.5]); b.box(m.ashlarD, [x1 + 0.3, 0.55, (wz + 0.5 + z1 + 0.5) / 2], [0.6, 0.6, z1 + 0.5 - wz - 0.5]);
  for (let k = 0; k < 5; k++) b.tube(m.iron, [x1 + 0.3, 0.25, wz - 0.4 + k * 0.2], [x1 + 0.3, 0.85, wz - 0.4 + k * 0.2], 0.022);
  }
  b.box(m.ashlarD, [cx, (fy + crown) / 2, z0 - 0.3], [W + 1, crown - fy, 0.6]); b.box(m.ashlarD, [cx, (fy + crown) / 2, z1 + 0.3], [W + 1, crown - fy, 0.6]);
  b.add(new THREE.CylinderGeometry(0.5, 0.5, 1, 24, 1, true, -PI / 2, PI).rotateX(PI / 2), vault, [cx, spring, cz], [W, L, (crown - spring) * 2]);
  for (let i = 1; i < 5; i++) { const z = z0 + (i * L) / 5; b.add(G.arch, m.ashlarD, [cx, spring, z], [W - 0.1, (crown - spring) * 2 - 0.1, 6], undefined, '#9a9088'); for (const s of [-1, 1]) b.box(m.stone, [cx + s * (W / 2 - 0.25), (fy + spring) / 2, z], [0.5, Hh, 0.6]); }
  // stairs down along the east wall at the near end
  for (let i = 0; i < 12; i++) b.box(m.stone, [x1 - 0.7, fy + 0.15 + i * 0.3, z1 - 0.6 - i * 0.36], [1.2, 0.3 + i * 0.3 * 0, 0.4]);
  for (let i = 0; i < 12; i++) b.box(m.ashlarD, [x1 - 0.7, fy + (i * 0.3) / 2, z1 - 0.6 - i * 0.36], [1.2, i * 0.3, 0.38]);
  // signage: POLVERE board on the far wall, chalk tally + 90 TONS on the west wall
  b.box(toon('polvereSign', {map: T.polvereTex(), ink: '#2a1610'}), [cx, fy + 3.0, z0 + 0.06], [3.0, 1.12, 0.1]);
  b.add(G.plane, m.chalk, [x0 + 0.02, fy + 2.1, cz], [4.2, 2.1, 1], [0, PI / 2, 0]);
  for (const z of [z0 + 2.5, cz + 1, z1 - 2.5]) { b.tube(m.iron, [cx, crown - 0.05, z], [cx, fy + 3.9, z], 0.02); lantern(b, m, [cx, fy + 3.6, z], 1.1); }
  const r = RNG(91); for (let i = 0; i < 4; i++) sack(b, m, [x0 + 0.7 + (i % 2) * 0.6, fy, z1 - 0.8 - Math.floor(i / 2) * 0.6], r);
}
// ---------------------------------------------------------------- square furniture
export function fountain(b: Builder, m: Mats) {
  b.cyl(m.stone, [0, 0.08, 0], 3.2, 0.16, undefined, 'cyl8'); b.add(G.cyl8, m.ashlar, [0, 0.5, 0], [5.2, 0.8, 5.2]); b.add(G.cyl8, m.stone, [0, 0.95, 0], [5.6, 0.14, 5.6]);
  b.add(G.cyl8, m.water, [0, 0.82, 0], [4.9, 0.05, 4.9]);
  b.cyl(m.ashlar, [0, 1.6, 0], 0.5, 1.6); b.cyl(m.stone, [0, 2.45, 0], 0.6, 0.15);
  b.add(new THREE.CylinderGeometry(0.5, 0.18, 1, 16), m.stone, [0, 2.75, 0], [2.4, 0.5, 2.4]); b.cyl(m.water, [0, 2.98, 0], 1.08, 0.04);
  b.cyl(m.stone, [0, 3.4, 0], 0.22, 0.9); b.sph(m.stone, [0, 4.0, 0], [0.55, 0.7, 0.55]); b.add(G.cone, m.stone, [0, 4.5, 0], [0.4, 0.6, 0.4]);
  for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + PI / 4; b.tube(m.iron, [Math.cos(a) * 0.45, 1.9, Math.sin(a) * 0.45], [Math.cos(a) * 0.8, 1.85, Math.sin(a) * 0.8], 0.05, '#c8a050'); b.sph(m.stone, [Math.cos(a) * 0.5, 1.95, Math.sin(a) * 0.5], 0.28); }
}
function stall(b: Builder, m: Mats, p: V3, ry: number, cv: THREE.Material, seed: number) {
  const r = RNG(seed); b.push(p, ry);
  b.box(m.wood, [0, 0.85, 0], [2.6, 0.1, 1.2]); b.box(m.woodD, [0, 0.45, 0.58], [2.6, 0.7, 0.05]);
  for (const [x, z, h] of [[-1.25, 0.55, 2.1], [1.25, 0.55, 2.1], [-1.25, -0.55, 2.6], [1.25, -0.55, 2.6]]) b.box(m.beam, [x, h / 2, z], [0.09, h, 0.09]);
  b.box(cv, [0, 2.4, 0], [3.0, 0.04, 1.6], [-0.35, 0, 0]); b.box(cv, [0, 2.03, 0.76], [3.0, 0.3, 0.02]);
  const goods = [['#d8342a', '#e8452e'], ['#f2d040', '#e8c030'], ['#f2992a', '#e88a20'], ['#7a3a8a', '#6a2a7a'], ['#7aa04a', '#5a8a3a']];
  for (let i = 0; i < 4; i++) { const g = goods[(seed + i) % 5]; b.box(m.wood, [-0.95 + i * 0.63, 0.98, 0.1], [0.56, 0.18, 0.8]); for (let k = 0; k < 10; k++) b.sph(m.plain, [-0.95 + i * 0.63 + (r() - 0.5) * 0.4, 1.12 + r() * 0.1, 0.1 + (r() - 0.5) * 0.6], 0.15, g[k % 2], true); }
  for (let i = 0; i < 3; i++) b.cyl(m.plain, [-0.8 + i * 0.7, 1.95, 0.48], 0.035, 0.45, '#8a3a2a');   // hanging salami
  for (let i = 0; i < 2; i++) { b.cyl(m.plain, [0.9 + i * 0.3, 0.97, -0.35], 0.18, 0.14, '#f2d48a'); }
  b.cyl(m.plain, [-1.6, 0.3, 0.5], 0.3, 0.6, '#a8784a', 'cyl8'); for (let k = 0; k < 6; k++) b.sph(m.plain, [-1.6 + (r() - 0.5) * 0.3, 0.64, 0.5 + (r() - 0.5) * 0.3], 0.13, goods[(seed + 2) % 5][0], true);
  crate(b, m, [1.6, 0, -0.2], 0.6, 0.3, undefined, r); crate(b, m, [1.6, 0.42, -0.2], 0.55, -0.2, goods[(seed + 1) % 5][0], r);
  b.pop();
}
function lampPost(b: Builder, m: Mats, p: V3) { b.cyl(m.stone, [p[0], 0.25, p[2]], 0.28, 0.5, undefined, 'cyl8'); b.cyl(m.iron, [p[0], 1.9, p[2]], 0.07, 3.0); b.tube(m.iron, [p[0], 3.3, p[2]], [p[0] + 0.5, 3.5, p[2]], 0.04); lantern(b, m, [p[0] + 0.55, 3.15, p[2]], 1.2); }

// ---------------------------------------------------------------- surroundings
const ROOFC = ['#e8c0a8', '#f2b494', '#d8a088', '#c89078', '#e8a882', '#d0b098', '#b88068'];
/** one roof over a w x d block at height h: gable (ridge along x) or hip, tinted, with ridge cap, eave cornice, chimneys, maybe an altana */
function roofOn(b: Builder, m: Mats, w: number, d: number, h: number, col: string, r: () => number) {
  const rc = ROOFC[Math.floor(r() * ROOFC.length)], rh = 1.1 + r() * 1.1, hip = r() < 0.35;
  b.box(m.trim, [0, h - 0.08, 0], [w + 0.3, 0.18, d + 0.3]);
  if (hip) { b.add(new THREE.ConeGeometry(0.5 * Math.SQRT2, 1, 4, 1).rotateY(PI / 4), m.roof, [0, h + rh / 2 + 0.02, 0], [w + 0.7, rh, d + 0.7], undefined, rc); }
  else { const a = Math.atan2(rh, d / 2 + 0.4), L = Math.hypot(d / 2 + 0.4, rh);
    b.add(G.prism, m.stucco, [0, h, 0], [d, rh * (d / 2) / (d / 2 + 0.4), w], [0, PI / 2, 0], col);
    for (const s of [-1, 1]) b.box(m.roof, [0, h + rh / 2 + 0.05, s * (d / 4 + 0.2)], [w + 0.5, 0.14, L], [s * a, 0, 0], rc);
    b.tube(m.roofFlat, [-w / 2 - 0.25, h + rh + 0.1, 0], [w / 2 + 0.25, h + rh + 0.1, 0], 0.1, rc); }
  const nc = 1 + (r() < 0.5 ? 1 : 0); for (let k = 0; k < nc; k++) { const cx = (r() - 0.5) * w * 0.7, cz = (r() - 0.5) * d * 0.4, ch = h + rh * 0.7 + 0.6 + r() * 0.8; b.box(m.stucco, [cx, ch / 2 + h / 2, cz], [0.5, ch - h + 0.2, 0.5], undefined, col); b.box(m.roofFlat, [cx, ch + 0.32, cz], [0.75, 0.12, 0.75], undefined, rc); b.add(G.prism, m.roofFlat, [cx, ch + 0.38, cz], [0.7, 0.25, 0.7], undefined, rc); }
  if (r() < 0.12) { const ax = (r() - 0.5) * w * 0.3, ah = h + rh * 0.55; for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(m.beam, [ax + px * 0.9, ah + 0.7, pz * 0.9], [0.12, 1.4, 0.12]); b.box(m.wood, [ax, ah, 0], [2.0, 0.12, 2.0]); b.add(new THREE.ConeGeometry(0.5 * Math.SQRT2, 1, 4, 1).rotateY(PI / 4), m.roof, [ax, ah + 1.6, 0], [2.4, 0.6, 2.4], undefined, rc); }
}
function bgHouse(b: Builder, m: Mats, x: number, z: number, ry: number, w: number, d: number, h: number, col: string, r: () => number) {
  b.push([x, 0, z], ry); b.box(m.stucco, [0, h / 2, 0], [w, h, d], undefined, col);
  if (h > 7) b.box(m.trim, [0, 3.2, 0], [w + 0.1, 0.14, d + 0.1]);
  roofOn(b, m, w, d, h, col, r);
  if (r() < 0.35) { const ww = w * 0.55, wd = d * 0.7, wh = Math.max(3.5, h - 3), sx = r() < 0.5 ? -1 : 1; b.push([sx * (w / 2 + ww / 2 - 0.1), 0, -d * 0.15]); b.box(m.stucco, [0, wh / 2, 0], [ww, wh, wd], undefined, COLS[Math.floor(r() * COLS.length)]); roofOn(b, m, ww, wd, wh, col, r); b.pop(); }
  for (const f of [0, 1, 2, 3]) if (3 * f + 2 < h) for (let i = 0; i < Math.floor(w / 2); i++) for (const sd of [-1, 1]) { const xx = -w / 2 + (i + 0.5) * (w / Math.floor(w / 2)); b.box(m.win, [xx, 3 * f + 1.7, sd * (d / 2 + 0.01)], [0.8, 1.3, 0.04]); b.box(m.shutter, [xx - 0.62, 3 * f + 1.7, sd * (d / 2 + 0.03)], [0.4, 1.3, 0.04], undefined, SHUT[(i + f) % 6]); b.box(m.shutter, [xx + 0.62, 3 * f + 1.7, sd * (d / 2 + 0.03)], [0.4, 1.3, 0.04], undefined, SHUT[(i + f) % 6]); }
  b.pop();
}
export const COLS = ['#e8b87a', '#d98a6a', '#f0d49a', '#e9a86a', '#f2dfb0', '#cf7a5a', '#e8c48a', '#e6a07a', '#efcf96', '#dca070', '#d4a890'];
const segDist = (x: number, z: number) => { const cx = Math.min(330, Math.max(12, x)); return Math.hypot(x - cx, z + (x < 40 ? 2 : 0)); };
/** ground height anywhere: flat piazza, the hillside street climbing east to the barn plateau (y 22), hills all round */
export const groundH = (x: number, z: number) => {
  const d = segDist(x, z), ring = Math.max(0, d - 105) / 150, bk = Math.max(0, x - 362), back = bk * 0.12 + Math.min(1, bk / 50) * (5 * Math.sin(z * 0.035 + 1.3) + 3 * Math.sin(z * 0.011 + x * 0.02));
  const n = Math.sin(x * 0.021) * Math.cos(z * 0.017) * 0.5 + Math.sin(x * 0.047 + z * 0.031) * 0.3 + Math.sin(z * 0.06) * 0.2;
  return slopeY(x) + back + (ring > 0 ? ring * ring * 32 + ring * 8 + n * 9 * Math.min(1, ring * 2) : 0);
};
/** aftermath damage test. wedge = [angleStart, angleEnd] radians around the church (atan2(z - cz, x - cx); 0 = +x = up the street):
 *  only that sector (out to 290 m) plus the church block is rubble. No wedge = the old default (80 m round the church + the whole street). */
export const RUIN_C: [number, number] = [CHURCH.x, CHURCH.zFront - 10];
export function isRuined(x: number, z: number, wedge?: [number, number]) {
  const dx = x - RUIN_C[0], dz = z - RUIN_C[1], d = Math.hypot(dx, dz);
  if (!wedge) return d < 80 || (x > 18 && x < 290 && Math.abs(z) < 40);
  if (d < 26) return true; if (d > 290 || x > 292) return false;
  let a = Math.atan2(dz, dx), a0 = wedge[0], a1 = wedge[1]; while (a < a0) a += Math.PI * 2; while (a > a0 + Math.PI * 2) a -= Math.PI * 2; return a <= a1;
}
/** ruined house centres (for smoke columns) for a given wedge */
export const ruinSpots = (wedge?: [number, number]): V3[] => HOUSES.filter((h) => isRuined(h.x, h.z, wedge)).map((h) => [h.x, h.y ?? 0, h.z] as V3);
/** where ruins smoke in the aftermath (house centres) */
export const RUIN_SPOTS: V3[] = HOUSES.filter((h) => isRuined(h.x, h.z)).map((h) => [h.x, h.y ?? 0, h.z] as V3);

export function surroundings(b: Builder, m: Mats, trees: Inst[][], opt: {aftermath?: boolean; wedge?: [number, number]} = {}) {
  const r = RNG(404), rub: Inst[] = trees[4] ?? [];
  const bg = (x: number, z: number, ry: number, w: number, d: number, h: number, col: string) => {
    const y = groundH(x, z);
    if (opt.aftermath && isRuined(x, z, opt.wedge)) { b.push([x, y, z], ry); for (let i = 0; i < 4; i++) { const ht = 0.8 + r() * 3; b.box(m.stucco, [-w / 2 + (i + 0.5) * w / 4, ht / 2 - 0.5, d / 2 - 0.25], [w / 4, ht + 1, 0.5], undefined, new THREE.Color(col).multiplyScalar(0.6).getStyle()); } b.box(m.stucco, [-w / 2 + 0.25, 1, 0], [0.5, 2 + r() * 2, d], undefined, new THREE.Color(col).multiplyScalar(0.55).getStyle()); b.pop();
      for (let i = 0; i < 14; i++) { const s = 0.4 + r() * 0.8; rub.push({p: [x + (r() - 0.5) * w, y + r() * 1.2, z + (r() - 0.5) * d], s: [s, s * 0.6, s], r: [r() * 3, r() * 3, r() * 3], c: r() < 0.5 ? '#b85a36' : new THREE.Color(col).multiplyScalar(0.7).getStyle()}); } return; }
    bgHouseY(b, m, x, y, z, ry, w, d, h, col, r);
  };
  // background city around the piazza
  for (let gx = -110; gx <= 24; gx += 9) for (let gz = -90; gz <= 70; gz += 8.5) {
    const x = gx + (r() - 0.5) * 2, z = gz + (r() - 0.5) * 2;
    if (x > -26 && x < 26 && z > -40 && z < 26) continue;
    if (Math.hypot(x - 12, z + 2) > 95 || r() < 0.12) continue;
    bg(x, z, (Math.floor(r() * 4) * PI) / 2 + (r() - 0.5) * 0.06, 6 + r() * 3.5, 6 + r() * 3, 6 + Math.floor(r() * r() * 4) * 3, COLS[Math.floor(r() * COLS.length)]);
  }
  // houses behind the street rows, thinning out uphill (terraced along the slope)
  for (const side of [-1, 1]) for (let row = 0; row < 3; row++) for (let x = 26 + row * 3; x < 280; x += 7.5 + r() * 2) {
    if (r() > 1.05 - x / 300 * (0.6 + row * 0.2)) { const z = side * (17 + row * 9 + r() * 2); bg(x, z, (side < 0 ? 0 : PI) + (r() - 0.5) * 0.08, 6 + r() * 2, 6 + r(), 6 + Math.floor(r() * 2) * 3, COLS[Math.floor(r() * COLS.length)]); }
  }
  // distant bell towers + the castle on the hill to the north
  for (const [x, z, h] of [[-60, -50, 30], [-30, 55, 24], [-90, 10, 26]] as V3[]) { if (opt.aftermath && isRuined(x, z, opt.wedge)) continue; b.box(m.ashlarD, [x, h / 2, z], [4, h, 4]); b.add(G.cone4, m.roofFlat, [x, h + 2.5, z], [3.6, 5, 3.6]); }
  const cy = groundH(-20, -160); b.box(m.ashlarD, [-20, cy + 6, -160], [60, 12, 14], undefined, '#c8b8a0'); for (let i = 0; i < 5; i++) { b.box(m.ashlarD, [-48 + i * 14, cy + 10, -160], [6, 20, 6], undefined, '#c8b8a0'); b.box(m.ashlarD, [-48 + i * 14, cy + 20.6, -160], [6.8, 1.2, 6.8], undefined, '#c8b8a0'); }
  b.box(m.ashlarD, [-20, cy + 18, -162], [8, 36, 8], undefined, '#c8b8a0'); b.add(G.cone4, m.roofFlat, [-20, cy + 39, -162], [8, 6, 8]);
  // terrain mesh: lush green / olive / gold-green patchwork fields, darker hedgerow seams, slope-shaded, finer near the barn
  const N = 240, S = 1400, geo = new THREE.PlaneGeometry(S, S, N, N).rotateX(-PI / 2), P = geo.attributes.position, cc = new Float32Array(P.count * 3), tmp = new THREE.Color();
  const PAL = ['#5f8a38', '#6e9a40', '#7fa548', '#8a9a3c', '#9aac4a', '#56803a', '#7a9040', '#a8b050'];
  const fh = (a: number, c: number) => { const x = Math.sin(a * 127.1 + c * 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) + 160, z = P.getZ(i), h = groundH(x, z); P.setXYZ(i, x, h - 0.06, z); geo.attributes.uv.setXY(i, x / 3, z / 3);
    const wx = x + 9 * Math.sin(z * 0.03), wz = z + 9 * Math.sin(x * 0.027), cx = Math.floor(wx / 42), cz = Math.floor(wz / 31), fx = wx / 42 - cx, fz = wz / 31 - cz;
    tmp.set(PAL[Math.floor(fh(cx, cz) * PAL.length)]);
    const seam = Math.min(fx, 1 - fx, fz, 1 - fz); if (seam < 0.07) tmp.lerp(new THREE.Color('#3e6230'), 0.65);
    const nz = Math.sin(x * 0.11 + z * 0.07) * Math.sin(x * 0.05 - z * 0.13); tmp.multiplyScalar(0.92 + 0.12 * nz);
    if (segDist(x, z) < 60 && x < 290) tmp.lerp(new THREE.Color('#8a9a50'), 0.4);
    cc.set([tmp.r, tmp.g, tmp.b], i * 3); }
  geo.computeVertexNormals(); geo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  (b as any).extraMeshes = [...((b as any).extraMeshes ?? []), Object.assign(new THREE.Mesh(geo, m.grass), {receiveShadow: true, frustumCulled: false})];
  // vineyards draped on the slopes
  for (let i = 0; i < 34; i++) { const a = r() * PI * 2, rr = 120 + r() * 140, x = (i % 2 ? 330 : 40) + Math.cos(a) * rr, z = Math.sin(a) * rr * 0.8; if (segDist(x, z) < 60) continue; const w = 30 + r() * 40, d = 20 + r() * 30, ry = r() * PI;
    const vg = new THREE.PlaneGeometry(w, d, 12, 12).rotateX(-PI / 2).rotateY(ry); const vp = vg.attributes.position; for (let k = 0; k < vp.count; k++) { const X = vp.getX(k) + x, Z = vp.getZ(k) + z; vp.setXYZ(k, X, groundH(X, Z) + 0.15, Z); }
    vg.computeVertexNormals(); b.add(vg, m.vines, [0, 0, 0], [1, 1, 1], [0, 0, 0], '#ffffff'); }
  // fields by the barn: strips of wheat / ploughed / green
  for (let i = 0; i < 6; i++) b.box(i % 3 === 1 ? m.dirt : m.grass, [370 + i * 7, BY - 0.04 + Math.max(0, 370 + i * 7 - 362) * 0.18, 30], [6.8, 0.1, 30], undefined, ['#e8c860', '#a07858', '#a8c060'][i % 3]);
  // trees: cypress, umbrella pines, olives
  const cyp: Inst[] = [], pine: Inst[] = [], trunk: Inst[] = [], olive: Inst[] = [];
  const tree = (x: number, z: number, kind: number) => { const y = groundH(x, z); if (kind === 0) { const h = 7 + r() * 6; cyp.push({p: [x, y + h / 2, z], s: [1.3 + r() * 0.5, h, 1.3 + r() * 0.5], c: ['#2e5a3a', '#355f3a', '#284e36'][Math.floor(r() * 3)]}); }
    else if (kind === 1) { const h = 6 + r() * 4; trunk.push({p: [x, y + h / 2, z], s: [0.35, h, 0.35], c: '#6a4a3a'}); pine.push({p: [x, y + h + 0.6, z], s: [6 + r() * 3, 1.8, 6 + r() * 3], c: '#3e6a3a'}); }
    else { olive.push({p: [x, y + 1.6, z], s: [3 + r(), 2.4, 3 + r()], c: ['#8aa070', '#7a9468', '#98a878'][Math.floor(r() * 3)]}); trunk.push({p: [x, y + 0.6, z], s: [0.3, 1.2, 0.3], c: '#6a5a4a'}); } };
  for (let i = 0; i < 700; i++) { const x = -250 + r() * 750, z = -300 + r() * 600; const d = segDist(x, z); if (d < 48 || (x > -30 && x < 30 && z > -45 && z < 30)) continue; if (x > 290 && x < 365 && Math.abs(z) < 20) continue; tree(x, z, r() < 0.45 ? 0 : r() < 0.5 ? 1 : 2); }
  for (let i = 0; i < 10; i++) { tree(352 + i * 8, -9, 0); tree(352 + i * 8, 9, 0); }
  for (const [x, z] of [[318, -16], [342, -15], [300, 14], [-30, 24], [-34, -30], [345, 13], [312, 16]]) { const k = r() < 0.6 ? 0 : 1; tree(x, z, x === 342 ? 0 : k); }   /* 342,-15: a cypress - an umbrella pine there floated, trunkless, right behind the barn rod */
  const vineRows: Inst[] = []; hillFarm(b, m, {cyp, pine, trunk, olive, vineRows}, r);
  trees.length = 0; trees.push(cyp, pine, trunk, olive, rub, vineRows);
}
/** the hillside around the barn: vineyard blocks (rows of vines on posts following the contour), dry-stone terrace walls,
 *  a white farm track winding up, farmhouses with cypress pairs, olive groves. Pushes instances into `o`. */
function hillFarm(b: Builder, m: Mats, o: {cyp: Inst[]; pine: Inst[]; trunk: Inst[]; olive: Inst[]; vineRows: Inst[]}, r: () => number) {
  const gy = groundH;
  // vineyard blocks: [cx, cz, along-z length, across-x depth]; rows run along z (the contour of the east slope) or along x on side hills
  const blocks: [number, number, number, number, boolean][] = [[392, -30, 46, 30, true], [395, 26, 40, 26, true], [430, -2, 54, 22, true], [372, 60, 36, 22, false], [360, -62, 40, 20, false], [455, 48, 40, 24, true], [460, -50, 44, 24, true], [250, 70, 50, 22, false], [240, -72, 46, 22, false], [300, 92, 40, 20, false], [500, 5, 50, 26, true]];
  for (const [cx, cz, L, D, alongZ] of blocks) {
    const rows = Math.floor(D / 2.4);
    for (let k = 0; k < rows; k++) for (let u = -L / 2; u <= L / 2; u += 0.9) {
      const x = alongZ ? cx - D / 2 + k * 2.4 : cx + u, z = alongZ ? cz + u : cz - D / 2 + k * 2.4, y = gy(x, z);
      o.vineRows.push({p: [x, y + 0.75, z], s: alongZ ? [0.55, 0.8, 1.2] : [1.2, 0.8, 0.55], c: ['#3e6a2a', '#4a7a30', '#56843a'][(k + Math.floor(u)) % 3]});
      if (Math.abs(u % 6) < 0.5) b.box(m.beam, [x, y + 0.6, z], [0.07, 1.2, 0.07], undefined, '#8a6a4a');
    }
    // soil under the rows (ploughed brown strip, draped)
    const sg = new THREE.PlaneGeometry(alongZ ? D : L, alongZ ? L : D, 10, 14).rotateX(-PI / 2); const sp = sg.attributes.position;
    for (let k = 0; k < sp.count; k++) { const X = sp.getX(k) + cx, Z = sp.getZ(k) + cz; sp.setXYZ(k, X, gy(X, Z) + 0.04, Z); } sg.computeVertexNormals(); b.add(sg, m.dirt, [0, 0, 0], [1, 1, 1], [0, 0, 0], '#8a7458');
    // dry-stone wall along the downhill edge
    const wl: V3[] = []; for (let u = -L / 2; u <= L / 2; u += 3) { const x = alongZ ? cx - D / 2 - 1.5 : cx + u, z = alongZ ? cz + u : cz - D / 2 - 1.5; wl.push([x, gy(x, z), z]); }
    for (let k = 0; k + 1 < wl.length; k++) { const a = wl[k], c = wl[k + 1]; b.box(m.ashlarD, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 0.35, (a[2] + c[2]) / 2], [alongZ ? 0.55 : 3.05, 0.8, alongZ ? 3.05 : 0.55], [0, 0, 0], '#c8b8a0'); }
  }
  // farm track: from the end of the lane up the hill, winding (draped white-ochre strip)
  const tp: [number, number][] = []; for (let k = 0; k <= 40; k++) { const t = k / 40; tp.push([366 + t * 190, 2 + 26 * Math.sin(t * 5.2) * t]); }
  { const n = tp.length, pos: number[] = [], idx: number[] = []; tp.forEach(([x, z], k) => { const q = tp[Math.min(n - 1, k + 1)], p0 = tp[Math.max(0, k - 1)], dx = q[0] - p0[0], dz = q[1] - p0[1], l = Math.hypot(dx, dz), nx = -dz / l * 1.6, nz = dx / l * 1.6; for (const s2 of [-1, 1]) { const X = x + nx * s2, Z = z + nz * s2; pos.push(X, gy(X, Z) + 0.07, Z); } if (k) { const a = (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); b.add(g, m.dirt, [0, 0, 0], [1, 1, 1], [0, 0, 0], '#d8c8a8'); }
  // farmhouses on the hills (each with a cypress pair and an olive grove)
  for (const [x, z, ry] of [[470, 30, 0.3], [520, -40, -0.2], [420, 90, 1.2], [360, -110, 0.6], [560, 60, -0.5], [200, 110, 0.1], [180, -120, 0.9], [610, -10, 0.2]] as V3[]) {
    const y = gy(x, z); bgHouseY(b, m, x, y, z, ry, 8 + r() * 3, 6 + r() * 2, 6 + Math.floor(r() * 2) * 3, COLS[Math.floor(r() * COLS.length)], r);
    for (const s2 of [-1, 1]) { const tx = x + Math.cos(ry) * 7 * s2, tz = z - Math.sin(ry) * 7 * s2, th = 10 + r() * 4; o.cyp.push({p: [tx, gy(tx, tz) + th / 2, tz], s: [1.4, th, 1.4], c: '#2e5a3a'}); }
    for (let k = 0; k < 14; k++) { const ox = x + 12 + (k % 4) * 6 + (r() - 0.5) * 1.5, oz = z - 10 + Math.floor(k / 4) * 6 + (r() - 0.5) * 1.5, oy = gy(ox, oz); o.olive.push({p: [ox, oy + 1.7, oz], s: [3.2, 2.4, 3.2], c: ['#8aa070', '#7a9468', '#98a878'][k % 3]}); o.trunk.push({p: [ox, oy + 0.6, oz], s: [0.3, 1.2, 0.3], c: '#6a5a4a'}); }
  }
  // scattered cypresses along the track and hedges, olive trees in depth
  tp.forEach(([x, z], k) => { if (k % 3) return; for (const s2 of [-1, 1]) { const tx = x, tz = z + s2 * 3.5, th = 8 + r() * 5; o.cyp.push({p: [tx, gy(tx, tz) + th / 2, tz], s: [1.3, th, 1.3], c: ['#2e5a3a', '#355f3a'][k % 2]}); } });
  for (let k = 0; k < 260; k++) { const a = r() * PI * 2, rr = 40 + r() * 230, x = 340 + Math.cos(a) * rr, z = Math.sin(a) * rr; if (segDist(x, z) < 30 || (x < 360 && Math.abs(z) < 25)) continue; const y = gy(x, z);
    if (r() < 0.45) { const th = 7 + r() * 6; o.cyp.push({p: [x, y + th / 2, z], s: [1.3 + r() * 0.4, th, 1.3 + r() * 0.4], c: ['#2e5a3a', '#355f3a', '#284e36'][k % 3]}); }
    else { o.olive.push({p: [x, y + 1.6, z], s: [3 + r(), 2.3, 3 + r()], c: ['#8aa070', '#7a9468', '#98a878'][k % 3]}); o.trunk.push({p: [x, y + 0.6, z], s: [0.3, 1.2, 0.3], c: '#6a5a4a'}); } }
}
function bgHouseY(b: Builder, m: Mats, x: number, y: number, z: number, ry: number, w: number, d: number, h: number, col: string, r: () => number) {
  b.push([0, y, 0]); bgHouse(b, m, x, z, ry, w, d, h, col, r); b.box(m.ashlarD, [x, -0.9, z], [Math.max(w, d) * 0.95, 2.2, Math.max(w, d) * 0.95], undefined, '#a89880'); b.pop();
}
/** the street surface: a ribbon that follows slopeY (cobbles, turning to a muddy lane near the barn) + a centre drain */
function street(b: Builder, m: Mats) {
  const mk = (x0: number, x1: number, w: number, zc: number, dy: number) => { const n = Math.ceil((x1 - x0) / 2), g = new THREE.PlaneGeometry(x1 - x0, w, n, 1).rotateX(-PI / 2); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) + (x0 + x1) / 2; P.setXYZ(i, x, slopeY(x) + dy, P.getZ(i) + zc); } g.computeVertexNormals(); return g; };
  b.add(mk(14, 276, 9.2, 0, 0.0), m.cobbleRoad, [0, 0, 0]);
  b.add(mk(274, 300, 9.2, 0, -0.005), m.dirt, [0, 0, 0], [1, 1, 1], [0, 0, 0], '#9a7050');
  b.add(mk(14, 280, 0.45, 0, 0.02), m.stone, [0, 0, 0], [1, 1, 1], [0, 0, 0], '#a89a88');
  for (const s of [-1, 1]) b.add(mk(14, 284, 0.4, s * 4.5, 0.06), m.stone, [0, 0, 0]);
}

// ---------------------------------------------------------------- the whole static town
export type TownVariant = {aftermath?: boolean; spire?: SpireState; towerCut?: boolean; section?: boolean; lit?: boolean; wedge?: [number, number]};
export function buildTown(v: TownVariant = {}) {
  const m = mats(), b = new Builder(), r = RNG(11), rub: Inst[] = [];
  for (const h of HOUSES) (v.aftermath && isRuined(h.x, h.z, v.wedge)) ? ruin(b, m, h, rub) : house(b, m, h, {lit: v.lit});
  church(b, m, {ruined: v.aftermath, section: v.section}); tower(b, m, {front: !v.towerCut, ruined: v.aftermath, spire: v.spire});
  crypt(b, m, {section: v.section});
  // piazza + street
  b.box(m.cobble, [0, -0.1, -2], [34, 0.2, 30]);
  //DBG b.box(m.cobbleRoad, [-2, -0.11, -4], [60, 0.2, 64]);
  street(b, m);
  if (!v.aftermath) {
    fountain(b, m);
    stall(b, m, [-8, 0, 5.5], 0.25, m.canvasR, 2); stall(b, m, [-9.5, 0, -4.5], PI / 2 - 0.15, m.canvasG, 5); stall(b, m, [8.5, 0, 6.5], -0.3, m.canvasY, 7); stall(b, m, [5.5, 0, 9.8], PI + 0.1, m.canvasB, 9);
    for (const p of [[-10, 0, 10], [10, 0, -9], [-10, 0, -10.5], [11, 0, 11]] as V3[]) lampPost(b, m, p);
    bench(b, m, [3.6, 0, -1.5], -PI / 2.4); bench(b, m, [-3.8, 0, 2.2], PI / 2.2);
    cart(b, m, [12.5, 0, 3.2], 2.6); cart(b, m, [120, slopeY(120), 3.0], -0.1);
    for (const p of [[-12.5, 0, -6], [-13, 0, 2.5], [12.8, 0, -5.2], [-6.5, 0, 12.5], [6.8, 0, 12.6], [13.2, 0, -12.5], [3.6, 0, -11.5], [-12.8, 0, -12]] as V3[]) pot(b, m, p, 1.1, ['#d8342a', '#e85a8a', '#f2f0e8', '#f2c040'][Math.floor(r() * 4)], r);
    for (const p of [[-13.3, 0, 7], [13.5, 0, 4.9], [-13, 0, -11.2], [1.2, 0, -12.2]] as V3[]) lemonTree(b, m, p, r);
    for (let i = 0; i < 14; i++) { const p: V3 = [[-12.8, -13, 13, 12.8, 14, 16][i % 6] + (r() - 0.5) * 1.5, 0, [-1, 0.5, -4, 3.8, -6, 4][i % 6] + (r() - 0.5) * 2]; if (i % 3) crate(b, m, p, 0.62, r() * 3, i % 2 ? ['#d8342a', '#f2c040', '#7aa04a'][i % 3] : undefined, r); else barrel(b, m, p, 0.9); }
    for (let i = 0; i < 6; i++) sack(b, m, [-10.6 + (i % 3) * 0.55, 0, -6.6 + Math.floor(i / 3) * 0.5], r);
    for (let i = 0; i < 9; i++) { const x = 2.5 + r() * 3, z = 3 + r() * 2.5, a = r() * 6; b.sph(m.plain, [x, 0.14, z], [0.18, 0.15, 0.28], '#8a8a98', true); b.sph(m.plain, [x + Math.sin(a) * 0.12, 0.25, z + Math.cos(a) * 0.12], 0.1, '#6a6a80', true); }
    // street dressing: pots, crates, barrels, lanterns every ~20 m
    for (let x = 30; x < 280; x += 9 + r() * 8) { const s = r() < 0.5 ? -1 : 1, y = slopeY(x); if (r() < 0.5) pot(b, m, [x, y, s * 3.9], 0.9, ['#d8342a', '#e85a8a', '#f2f0e8'][Math.floor(r() * 3)], r); else if (r() < 0.5) crate(b, m, [x, y, s * 3.8], 0.6, r() * 3, '#d8342a', r); else barrel(b, m, [x, y, s * 3.8], 0.85); }
  } else {
    // aftermath dressing: the fountain broken, a toppled cart, beams across the street
    b.add(G.cyl8, m.ashlar, [0, 0.4, 0], [5.2, 0.8, 5.2], undefined, '#9a9088'); b.cyl(m.ashlar, [0.4, 0.6, 0.3], 0.5, 1.2, '#9a9088');
    if (isRuined(62, 1.2, v.wedge)) cart(b, m, [62, slopeY(62) + 0.65, 1.2], 0.5, false);
    for (let i = 0; i < 30; i++) { const x = 20 + r() * 260, y = slopeY(x), z = (r() < 0.5 ? -1 : 1) * (2 + r() * 2.5); if (!isRuined(x, z, v.wedge)) continue; b.tube(m.charred, [x, y + 0.1, z], [x + (r() - 0.5) * 4, y + 0.15 + r() * 0.5, z + (r() - 0.5) * 2], 0.14, '#ffffff', true); }
    for (let i = 0; i < 260; i++) { const x = 16 + r() * 268, y = slopeY(x), z = (r() - 0.5) * 8.5, s = 0.2 + r() * 0.5; if (!isRuined(x, z, v.wedge)) continue; rub.push({p: [x, y + s * 0.25, z], s: [s, s * 0.6, s * 0.9], r: [r() * 3, r() * 3, r() * 3], c: r() < 0.4 ? '#b85a36' : r() < 0.5 ? '#c8b8a0' : '#e0b080'}); }
    for (let i = 0; i < 160; i++) { const a = r() * 6.28, rr = r() * 26, x = CHURCH.x + Math.cos(a) * rr * 0.7, z = CHURCH.zFront - 10 + Math.sin(a) * rr, s = 0.4 + r() * 1.1; rub.push({p: [x, s * 0.3 + r() * 1.5, z], s: [s, s * 0.6, s * 0.9], r: [r() * 3, r() * 3, r() * 3], c: r() < 0.6 ? '#b8a890' : '#8a8078'}); }
  }
  // washing lines across the street and piazza corners
  for (const [x, h] of [[29, 8.2], [66, 6.2], [150, 5.4]] as [number, number][]) if (!v.aftermath) washing(b, m, [x, slopeY(x) + h, -4.5], [x + 0.6, slopeY(x + 0.6) + h - 0.3, 4.5], r);
  if (!v.aftermath) { washing(b, m, [-15, 7.2, 4.6], [-15, 7.0, 12.8], r); washing(b, m, [-7.5, 8.6, 13], [-14.9, 8.2, 6], r); }
  const trees: Inst[][] = [[], [], [], [], rub]; surroundings(b, m, trees, {aftermath: v.aftermath, wedge: v.wedge});
  const grp = b.build();
  for (const em of (b as any).extraMeshes ?? []) grp.add(em);
  grp.add(instanced(G.cone, m.cypress, trees[0])); grp.add(instanced(G.sphLo, m.leaf, trees[1])); grp.add(instanced(G.cyl8, m.beam, trees[2])); grp.add(instanced(G.sphLo, m.leaf, trees[3]));
  if (trees[4].length) {   // rubble: broken roof tiles (curved terracotta), stones, plaster/wall chunks
    const T = trees[4], tiles = T.filter((q) => q.c === '#b85a36'), STONE = ['#8a8078', '#c8b8a0', '#b8a890', '#e0b080'], stones = T.filter((q) => STONE.includes(q.c as string)), chunks = T.filter((q) => q.c !== '#b85a36' && !STONE.includes(q.c as string));
    grp.add(instanced(G.halfCyl, m.roof, tiles.map((q) => ({...q, s: [q.s[0] * 0.55, q.s[0] * 0.14, q.s[0] * 0.38] as V3, c: '#e8b8a0'}))));
    grp.add(instanced(G.sphLo, m.stone, stones.map((q) => ({...q, s: [q.s[0] * 1.1, q.s[1] * 1.1, q.s[2] * 1.1] as V3}))));
    grp.add(instanced(G.box, m.stucco, chunks)); }
  if (trees[5]?.length) grp.add(instanced(G.sphLo, m.leaf, trees[5], false));
  return grp;
}

/** painted far hills: 3 ridge rings around the camera just inside the 450 m far plane, hazier with distance, cypress
 *  silhouettes on the nearest ridge. Rebuilt per frame (cheap) so every take has a soft layered horizon. */
export const HillBackdrop: React.FC = () => {
  const {camera} = useThree();
  const RINGS = [{r: 360, h: [16, 38], c: ['#5a7650', '#6f8a62'], s: 1}, {r: 430, h: [26, 52], c: ['#6e8478', '#8298 8a'.replace(' ', '')], s: 2}], SEG = 220;
  const g = useMemo(() => RINGS.map((R) => { const geo = new THREE.BufferGeometry(), pos = new Float32Array((SEG + 1) * 2 * 3), col = new Float32Array((SEG + 1) * 2 * 3), idx: number[] = [];
    for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const c0 = new THREE.Color(R.c[0]), c1 = new THREE.Color(R.c[1]); for (let i = 0; i <= SEG; i++) { col.set([c1.r, c1.g, c1.b], i * 6); col.set([c0.r, c0.g, c0.b], i * 6 + 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
    const me = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide})); me.frustumCulled = false; return me; }), []);
  const cx = camera.position.x, cz = camera.position.z;
  g.forEach((me, k) => { const R = RINGS[k], P = me.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i <= SEG; i++) { const a = (i / SEG) * Math.PI * 2, x = cx + Math.cos(a) * R.r, z = cz + Math.sin(a) * R.r, wa = a * 3 + R.s;
      const base = Math.min(groundH(x, z), camera.position.y) - 25, top = Math.max(groundH(x, z) + 8, base + 25 + R.h[0] + (R.h[1] - R.h[0]) * (0.5 + 0.3 * Math.sin(wa * 2.1) + 0.2 * Math.sin(wa * 5.3 + R.s)));
      P.setXYZ(i * 2, x, top, z); P.setXYZ(i * 2 + 1, x, base, z); }
    P.needsUpdate = true; me.geometry.computeBoundingSphere(); });
  return <>{g.map((me, i) => <primitive key={i} object={me} />)}</>;
};
/** the static town as a React component (memoised per variant). backdrop = painted far-hill rings (default on) */
export const StormTown: React.FC<TownVariant & {backdrop?: boolean}> = ({backdrop = true, ...v}) => {
  const key = JSON.stringify(v);
  const g = useMemo(() => buildTown(v), [key]);
  return <><primitive object={g} />{backdrop && <HillBackdrop />}</>;
};

/** the bells (main bell with FULGURA FRANGO + rope wheel, two small bells). swing = radians about the headstock (x) axis */
export const Bells: React.FC<{swing?: number; glow?: number}> = ({swing = 0, glow = 0}) => {
  const g = useMemo(() => {
    const m = mats(), b = new Builder(), [px, py, pz] = BELL_PIVOT;
    const bm = (m as any).bell as THREE.Material;
    b.add(BELL_GEO, bm, [0, 0, 0], [1.8, 1.8, 1.8]);
    b.box(m.beam, [0, 0.12, 0], [0.4, 0.3, 1.0]); b.tube(m.iron, [0, -0.15, 0], [0, -1.2, 0], 0.04); b.sph(m.iron, [0, -1.25, 0], 0.17);
    b.cyl(m.iron, [0, 0, 0], 0.07, 2.4, undefined, 'cyl', [0, 0, PI / 2]);
    // the rope wheel (yz plane) at the rope's x
    const wx = ROPE_XZ[0] - px; b.add(G.torus, m.beam, [wx, 0, 0], [1.7, 1.7, 1.5], [0, PI / 2, 0]); for (let k = 0; k < 4; k++) b.box(m.beam, [wx, 0, 0], [0.06, 1.6, 0.08], [(k * PI) / 4, 0, 0]);
    const main = b.build({inkMul: 1.1});
    const b2 = new Builder();
    for (const sz of [-1.3, 1.3]) { b2.add(BELL_GEO, m.bronze, [-1.55, 0, sz], [0.82, 0.82, 0.82]); b2.box(m.beam, [-1.55, 0.06, sz], [0.25, 0.18, 0.6]); b2.sph(m.iron, [-1.55, -0.6, sz], 0.09); }
    const small = b2.build();
    const root = new THREE.Group(); root.position.set(px, py, pz); const a = new THREE.Group(); a.add(main); const c = new THREE.Group(); c.add(small); root.add(a, c); (root as any).swingA = a; (root as any).swingC = c; return root;
  }, []);
  (g as any).swingA.rotation.x = swing; (g as any).swingC.rotation.x = -swing * 0.8;
  const bm = (mats() as any).bell as THREE.MeshToonMaterial; bm.emissive.set('#2a1804').lerp(new THREE.Color('#9fd8ff'), Math.min(1, glow));
  return <primitive object={g} />;
};

/** the bell rope: wheel rim -> ceiling hole -> the sally (striped grip) at the ringer's hands -> slack tail on the floor.
 *  wet = darker + glossy drips (t = seconds, drives the drips); glow 0..1 = charged (blue-white); pull 0..1 lowers the sally */
export const BellRope: React.FC<{wet?: boolean; glow?: number; pull?: number; t?: number}> = ({wet = true, glow = 0, pull = 0, t = 0}) => {
  const [rx, rz] = ROPE_XZ, top = BELL_PIVOT[1], dy = -0.35 * pull;
  const g = useMemo(() => {
    const m = mats(), b = new Builder(), mat = wet ? m.ropeWet : m.rope;
    b.line(mat, [[rx, top, rz], [rx, TOWER_CEIL, rz], [rx, 1.8, rz]], 0.04);
    const tail: V3[] = [[rx, 1.4, rz + 0.03], [rx - 0.04, 1.0, rz + 0.12], [rx - 0.12, 0.55, rz + 0.24], [rx - 0.25, 0.2, rz + 0.3], [rx - 0.42, 0.06, rz + 0.26], [rx - 0.62, 0.05, rz + 0.12], [rx - 0.7, 0.05, rz - 0.08]];
    b.line(mat, tail, 0.035);
    const e = tail[tail.length - 1]; b.sph(mat, e, [0.12, 0.1, 0.12]);   // the end knot
    // (no frayed fan: seven strands at the floor end read as a red hand)
    const sally = toon('sally' + wet, {map: (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d')!; const cols = wet ? ['#5a2a22', '#8a7a62', '#5a2a22', '#3e3428'] : ['#8a3a2a', '#c8b898', '#8a3a2a', '#6a5a48']; for (let i = 0; i < 16; i++) { x.fillStyle = cols[i % 4]; x.fillRect(0, i * 16, 64, 16); } x.strokeStyle = 'rgba(20,10,10,.4)'; x.lineWidth = 2; for (let i = 0; i < 40; i++) { x.beginPath(); x.moveTo(0, i * 7); x.lineTo(64, i * 7 + 10); x.stroke(); } const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace; return tt; })(), ink: '#1e1014'});
    b.add(G.cyl, sally, [rx, 1.62, rz + 0.02], [0.11, 0.42, 0.11]);
    return {grp: b.build({inkMul: 1.2}), mat};
  }, [wet]);
  g.grp.position.y = dy;
  (g.mat as THREE.MeshToonMaterial).emissive.set('#000000').lerp(new THREE.Color('#bfe4ff'), Math.min(1, glow));
  const drops = useMemo(() => { const d = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 6, 5), new THREE.MeshBasicMaterial({color: '#9ab8d8', transparent: true, opacity: 0.45, depthWrite: false}), 14); d.layers.set(LAYER_FX); return d; }, []);
  if (wet) { const o = new THREE.Object3D(); for (let i = 0; i < 14; i++) { const ph = ((t * 0.9 + i * 0.37) % 1 + 1) % 1, y0 = 1.2 + (i % 7) * 0.45; o.position.set(rx + 0.03 * ((i % 3) - 1), y0 - ph * ph * 1.6 + dy, rz + 0.04 * ((i % 2) * 2 - 1)); o.scale.set(1, 1.6, 1); o.updateMatrix(); drops.setMatrixAt(i, o.matrix); } drops.instanceMatrix.needsUpdate = true; drops.count = 14; } else drops.count = 0;
  drops.frustumCulled = false;
  return <><primitive object={g.grp} /><primitive object={drops} /></>;
};

/** the powder kegs, stacked in fill order; fill 0..1 (time-lapse) pops them in one by one with a little drop */
export const Kegs: React.FC<{fill?: number}> = ({fill = 1}) => {
  const n = KEG_SLOTS.length;
  const g = useMemo(() => { const m = mats(); return instanced(BARREL, (m as any).keg, KEG_SLOTS.map((k) => ({p: k.p, s: [0.8, 1.05, 0.8] as V3, r: k.r, c: '#ffffff'}))); }, []);
  const shown = fill * n, o = new THREE.Object3D();
  g.children.forEach((im) => { const I = im as THREE.InstancedMesh; KEG_SLOTS.forEach((k, i) => { const a = Math.min(1, Math.max(0, shown - i)); o.position.set(k.p[0], k.p[1], k.p[2]); /* no drop-in: kegs never hang in mid-air */ o.rotation.set(...k.r); const s = a > 0 ? 1 : 0; o.scale.set(0.8 * s, 1.05 * s, 0.8 * s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.instanceMatrix.needsUpdate = true; });
  return <primitive object={g} />;
};
export const KEG_COUNT = KEG_SLOTS.length;
