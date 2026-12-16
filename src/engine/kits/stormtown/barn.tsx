// STORMTOWN hero barn at the top of the street + THE KEY OBJECT: one iron rod on the ridge, one wire down the NW gable
// corner (outside the wall, on wooden spacers), into the dirt, 1 m down to an iron stake. Wooden gutter + downpipe on the
// same corner (the analogy). Open west doors; interior with cow, hay, loft, stool, candle. Fence + gate, muddy lane.
// The rod/wire is its own component (glow 0..1). Chunky on purpose: 5 cm rod, 3 cm wire, so it reads on a phone.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Builder, G, RNG, toon} from './ink';
import {mats, type Mats} from './mats';
import {BARN, ROD, WIRE, STAKE, GUTTER, slopeY} from './layout';
import {crate, barrel, pot, lantern} from './town';
import {signTex} from './tex';
import {Yard} from './yard';
import type {V3} from '../../core/clock';

const PI = Math.PI;
/** a simple toon cow (local: faces -x), ~1.4 m tall */
export function cow(b: Builder, m: Mats, p: V3, ry = 0) {
  b.push(p, ry);
  b.sph(m.plain, [0, 1.0, 0], [1.7, 0.85, 0.85], '#f2efe6'); b.sph(m.plain, [0.25, 1.12, 0.2], [0.6, 0.4, 0.5], '#3a2a2a'); b.sph(m.plain, [-0.45, 0.95, -0.25], [0.5, 0.42, 0.4], '#3a2a2a');
  for (const [x, z] of [[-0.6, -0.25], [-0.6, 0.25], [0.6, -0.25], [0.6, 0.25]]) b.cyl(m.plain, [x, 0.36, z], 0.09, 0.72, '#f2efe6');
  b.sph(m.plain, [-1.05, 1.25, 0], [0.5, 0.55, 0.45], '#f2efe6'); b.sph(m.plain, [-1.3, 1.1, 0], [0.32, 0.3, 0.36], '#f2b8b0');
  for (const s of [-1, 1]) { b.add(G.cone, m.plain, [-1.0, 1.58, s * 0.2], [0.07, 0.25, 0.07], [0, 0, -s * 0.4 * 0 + 0.3], '#f2e3c0'); b.sph(m.plain, [-0.95, 1.42, s * 0.3], [0.12, 0.08, 0.22], '#f2efe6'); b.sph(m.plain, [-1.25, 1.33, s * 0.15], 0.06, '#1e1418'); }
  b.tube(m.plain, [0.85, 1.2, 0], [1.0, 0.55, 0], 0.03, '#f2efe6'); b.sph(m.plain, [1.0, 0.5, 0], 0.08, '#3a2a2a');
  b.sph(m.plain, [0.1, 0.62, 0], [0.3, 0.16, 0.3], '#f2b8b0');
  b.pop();
}
export function buildBarn(opt: {cut?: boolean} = {}) {
  const m = mats(), b = new Builder(), r = RNG(71), {w, d, wallH, ridgeH, eaveH, over} = BARN, hw = w / 2, hd = d / 2, t = 0.16;
  const wallC = '#e8dccc', boardC = '#e0d0bc';
  b.push([BARN.x, BARN.y, BARN.z]);
  // foundation + floor
  b.box(m.ashlarD, [0, -0.6, 0], [w + 0.3, 1.6, d + 0.3], undefined, '#b8a890'); b.box(m.dirt, [0, 0.21, 0], [w - 0.2, 0.02, d - 0.2], undefined, '#b89060');
  // walls (separate so the interior reads through the doors / in the cutaway). East gable = front: door opening z -1.4..1.4
  const wy = 0.2 + (wallH - 0.2) / 2, wh = wallH - 0.2;
  b.box(m.barnWood, [0, wy, -hd + t / 2], [w, wh, t], undefined, wallC);
  if (!opt.cut) b.box(m.barnWood, [0, wy, hd - t / 2], [w, wh, t], undefined, wallC); else b.box(m.barnWood, [hw - 0.6, wy, hd - t / 2], [1.2, wh, t], undefined, wallC);
  b.box(m.barnWood, [-hw + t / 2, wy, 0], [t, wh, d], undefined, wallC);
  for (const s of [-1, 1]) b.box(m.barnWood, [hw - t / 2, wy, s * (hd + 1.4) / 2], [t, wh, hd - 1.4], undefined, wallC);
  b.box(m.barnWood, [hw - t / 2, 3.5 + (wallH - 3.5) / 2, 0], [t, wallH - 3.5, 2.8], undefined, wallC);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(m.beam, [sx * (hw - 0.1), wallH / 2 + 0.1, sz * (hd - 0.1)], [0.3, wallH - 0.2, 0.3]);
  for (const sz of [-1, 1]) if (!(opt.cut && sz > 0)) b.box(m.beam, [0, wallH - 0.05, sz * (hd - 0.05)], [w + 0.2, 0.26, 0.3]);
  b.box(m.beam, [0, 2.2, -hd - 0.02], [w, 0.14, 0.1]); if (!opt.cut) b.box(m.beam, [0, 2.2, hd + 0.02], [w, 0.14, 0.1]);
  // gables + roof + barge boards + ridge
  for (const sx of [-1, 1]) b.add(G.prism, m.barnWoodL, [sx * (hw - t / 2), wallH + 0.05, 0], [d, ridgeH - wallH - 0.15, t], [0, PI / 2, 0], boardC);
  const a = Math.atan2(ridgeH - eaveH, hd + over), L = Math.hypot(ridgeH - eaveH, hd + over);
  for (const s of [-1, 1]) b.box(m.roof, [0, (ridgeH + eaveH) / 2 - 0.09, s * (hd + over) / 2], [w + 1.0, 0.18, L], [s * a, 0, 0], '#e8c0a8');
  b.tube(m.roofFlat, [-hw - 0.5, ridgeH + 0.03, 0], [hw + 0.5, ridgeH + 0.03, 0], 0.15, '#b8603a');
  for (const sx of [-1, 1]) for (const s of [-1, 1]) b.tube(m.beam, [sx * (hw + 0.5), ridgeH - 0.06, 0], [sx * (hw + 0.5), eaveH - 0.14, s * (hd + over)], 0.08);
  // east gable (front): the open double doors swung out, frame, lintel; west gable: hay-loft hatch + pulley + small door
  b.box(m.beam, [hw + 0.05, 3.55, 0], [0.22, 0.24, 3.2]); for (const s of [-1, 1]) b.box(m.beam, [hw + 0.05, 1.75, s * 1.48], [0.22, 3.5, 0.22]);
  for (const s of [-1, 1]) { b.push([hw + 0.08, 0, s * 1.4], -s * 1.75); b.box(m.barnWoodL, [0, 1.75, -s * 0.7], [0.1, 3.3, 1.38], undefined, '#a87850');
    for (const y of [0.5, 1.75, 3.0]) b.box(m.beam, [0.07, y, -s * 0.7], [0.06, 0.16, 1.3]); b.box(m.beam, [0.07, 1.12, -s * 0.7], [0.06, 1.4, 0.14], [s * 0.72, 0, 0]); b.box(m.beam, [0.07, 2.38, -s * 0.7], [0.06, 1.4, 0.14], [s * 0.72, 0, 0]); b.pop(); }
  b.box(m.dirt, [hw + 1.0, 0.02, 0], [2.0, 0.04, 3.0], undefined, '#8a6a4a');
  b.box(m.win, [hw + 0.01, wallH + 0.9, 0], [0.04, 1.2, 1.1], undefined, '#4a3a30'); b.box(m.beam, [hw + 0.05, wallH + 1.55, 0], [0.12, 0.12, 1.3]);
  b.box(m.win, [-hw - 0.01, wallH + 0.9, 0], [0.04, 1.2, 1.1], undefined, '#4a3a30'); b.box(m.beam, [-hw - 0.3, wallH + 2.05, 0], [0.9, 0.2, 0.2]); b.tube(m.rope, [-hw - 0.65, wallH + 1.95, 0], [-hw - 0.65, 2.8, 0], 0.02);
  for (let i = 0; i < 6; i++) b.sph(m.hay, [-hw - 0.05 + r() * 0.15, wallH + 0.4 + r() * 0.3, (r() - 0.5) * 0.9], [0.35, 0.25, 0.4]);
  b.box(m.door, [-hw - 0.03, 1.1, -1.8], [0.06, 2.0, 0.9], undefined, '#c8a080');
  // south wall: small shuttered window (east part)
  if (!opt.cut) { b.box(m.win, [-1.0, 2.6, hd + 0.01], [0.9, 0.9, 0.04]); b.box(m.beam, [-1.0, 3.12, hd + 0.06], [1.2, 0.14, 0.12]); b.box(m.beam, [-1.0, 2.1, hd + 0.08], [1.2, 0.12, 0.2]);
  b.box(m.shutter, [-1.7, 2.6, hd + 0.05], [0.45, 0.9, 0.05], undefined, '#3f7a5a'); b.box(m.shutter, [-0.3, 2.6, hd + 0.05], [0.45, 0.9, 0.05], undefined, '#3f7a5a'); }
  // wooden gutter (V trough on iron brackets) along the south eave, falling west + downpipe at the SW corner + spout
  const gy = GUTTER.y - BARN.y, gz = GUTTER.z - BARN.z, px = GUTTER.pipeX - BARN.x, pz = GUTTER.pipeZ - BARN.z;
  for (const s of [-1, 1]) b.box(m.wood, [0, gy, gz + s * 0.1], [w + 0.9, 0.2, 0.04], [s * 0.5, 0, -0.012], '#9a7048');
  b.box(m.wood, [0, gy - 0.08, gz], [w + 0.9, 0.04, 0.12], [0, 0, -0.012], '#9a7048');
  for (let x = -hw; x <= hw; x += 1.4) b.box(m.iron, [x, gy - 0.12, gz - 0.12], [0.05, 0.05, 0.5]);
  const tin = toon('tin', {color: '#a8acb4', ink: '#2a2c34'}); b.line(tin, [[px, gy - 0.05, gz], [px, gy - 0.45, pz], [px, 0.4, pz], [px, 0.12, pz + 0.38]], 0.1);
  for (const y of [1.0, 2.2, 3.4]) b.box(m.iron, [px, y, pz - 0.08], [0.22, 0.05, 0.12]);
  b.box(m.stone, [px, 0.03, pz + 0.6], [0.5, 0.06, 0.5], undefined, '#a89a88');
  // interior: loft over the east half, hay, cow in a stall, stool + candle crate, tools
  if (true) {
    b.box(m.woodD, [-hw + 2.0, 2.5, 0], [4.0, 0.14, d - 0.4]); for (const z of [-1.5, 1.5]) b.box(m.beam, [-hw + 4.0, 1.25, z], [0.2, 2.5, 0.2]);
    for (let i = 0; i < 18; i++) b.sph(m.hay, [-hw + 1.3 + r() * 2.4, 2.75 + r() * 0.5, (r() - 0.5) * 3.8], [1.0, 0.6, 0.85]);   // kept inside the walls (bulges poked through as floating orange blobs)
    for (let i = 0; i < 10; i++) b.sph(m.hay, [-hw + 1.1 + r() * 0.8, 0.5 + r() * 0.4, -1.0 - r() * 1.5], [0.9, 0.7, 0.8]);
    b.box(m.beam, [-0.5, 0.6, -0.5], [0.14, 1.2, 2.6]); b.box(m.wood, [-2.4, 0.5, -0.05], [3.6, 0.08, 0.2]); b.box(m.wood, [-2.4, 0.95, -0.05], [3.6, 0.08, 0.2]);
    cow(b, m, [-2.2, 0.2, -1.6], PI);
    b.box(m.wood, [-0.9, 0.5, -2.6], [0.6, 0.6, 1.2]); for (let i = 0; i < 4; i++) b.sph(m.hay, [-0.9, 0.85, -2.2 - i * 0.25], [0.5, 0.3, 0.4]);
    crate(b, m, [-2.7, 0.2, 1.3], 0.6, 0.2); b.cyl(m.plain, [-2.7, 0.71, 1.3], 0.05, 0.22, '#f2efe6'); b.cyl(m.iron, [-2.7, 0.6, 1.3], 0.09, 0.03, '#c8a050');
    b.cyl(m.woodD, [-2.0, 0.45, 1.0], 0.22, 0.06); for (let k = 0; k < 3; k++) { const aa = (k / 3) * PI * 2; b.tube(m.woodD, [-2.0 + Math.cos(aa) * 0.15, 0.43, 1.0 + Math.sin(aa) * 0.15], [-2.0 + Math.cos(aa) * 0.25, 0.2, 1.0 + Math.sin(aa) * 0.25], 0.025); }
    b.box(m.plain, [-2.7, 0.66, 1.55], [0.2, 0.05, 0.28], [0, 0.3, 0], '#e8dcc0');
    for (let i = 0; i < 3; i++) b.tube(m.beam, [-hw + 0.25, 0.25, 2.4 - i * 0.35], [-hw + 0.2, 1.8, 2.35 - i * 0.35], 0.03);
    lantern(b, m, [0.3, 3.0, 0], 0.9); b.tube(m.iron, [0.3, 3.55, 0], [0.3, wallH - 0.1, 0], 0.015);
  }
  // yard dressing (outside the west doors and along the south wall)
  for (let i = 0; i < 4; i++) b.add(G.cyl, m.hay, [hw + 3.2 + (i % 2) * 1.3, 0.55, -2.5 - Math.floor(i / 2) * 1.4], [1.2, 1.2, 1.1], [PI / 2, 0, 0.1 * i]);
  b.add(G.cyl, m.hay, [hw + 3.8, 1.5, -3.1], [1.1, 1.1, 1.0], [PI / 2, 0, 0.2]);
  b.tube(m.beam, [hw + 0.3, 0.02, -2.3], [hw + 0.08, 2.4, -2.0], 0.035); for (let k = -1; k <= 1; k++) b.tube(m.iron, [hw + 0.08, 2.4, -2.0 + k * 0.09], [hw + 0.06, 2.85, -1.96 + k * 0.11], 0.012);
  b.tube(m.beam, [hw + 0.3, 0.6, 1.9], [hw + 0.1, 1.9, 2.05], 0.03); b.box(m.iron, [hw + 0.32, 0.42, 1.88], [0.06, 0.36, 0.26], [0, 0, -0.15]);
  b.add(G.torus, m.woodD, [4.6, 0.72, hd + 0.25], [1.4, 1.4, 2.4], [0.15, 0, 0]); for (let k = 0; k < 6; k++) b.box(m.woodD, [4.6, 0.72, hd + 0.25], [1.3, 0.05, 0.05], [0.15, 0, (k * PI) / 6]);
  b.box(m.wood, [1.6, 0.35, hd + 1.3], [1.8, 0.5, 0.6]); b.box(m.water, [1.6, 0.58, hd + 1.3], [1.6, 0.04, 0.45]);
  b.cyl(m.woodD, [hw + 4.2, 0.3, -3.6], 0.35, 0.6); b.tube(m.beam, [hw + 4.2, 0.62, -3.6], [hw + 4.5, 1.1, -3.4], 0.03); b.box(m.iron, [hw + 4.5, 1.1, -3.4], [0.06, 0.18, 0.2]);   // chopping block moved off the door's sightline (its axe crossed faces)
  for (let i = 0; i < 18; i++) b.cyl(m.woodD, [-hw - 0.6, 0.12 + Math.floor(i / 6) * 0.2, -2.5 + (i % 6) * 0.2 * 0 + (i % 6) * 0.22], 0.1, 1.0, '#b88a5a', 'cyl8', [0, 0, PI / 2]);
  barrel(b, m, [hw + 0.6, 0, -2.6], 0.9, false, 0.3); crate(b, m, [hw + 1.6, 0, -2.8], 0.6, 0.4, '#d8342a', r); crate(b, m, [hw + 2.2, 0, -2.2], 0.6, -0.3, '#7aa04a', r);
  for (const [x, z] of [[hw + 2.2, 1.0], [hw + 2.5, 0.6]]) { b.cyl(m.wood, [x, 0.2, z], 0.17, 0.36, '#9a7048', 'cyl8'); b.cyl(m.iron, [x, 0.3, z], 0.175, 0.03); }
  b.cyl(m.water, [hw + 2.2, 0.36, 1.0], 0.14, 0.02);
  b.tube(m.iron, [hw, 3.3, -1.8], [hw + 0.45, 3.3, -1.8], 0.025); lantern(b, m, [hw + 0.45, 2.95, -1.8], 0.9);
  pot(b, m, [-0.4, 0, hd + 0.4], 0.8, '#d8342a', r);
  for (let i = 0; i < 5; i++) { const cx = hw + 2.0 + r() * 3, cz = -0.5 + r() * 3, aa = r() * 6; b.sph(m.plain, [cx, 0.22, cz], [0.32, 0.3, 0.4], i % 2 ? '#f2efe6' : '#b8683a', true); b.sph(m.plain, [cx + Math.sin(aa) * 0.17, 0.42, cz + Math.cos(aa) * 0.17], 0.16, i % 2 ? '#f2efe6' : '#b8683a', true); b.sph(m.plain, [cx + Math.sin(aa) * 0.17, 0.53, cz + Math.cos(aa) * 0.17], 0.06, '#d8342a', true); }
  // puddles (muddy yard)
  for (let i = 0; i < 6; i++) b.add(G.cyl, m.water, [-hw - 3 - r() * 12, 0.01, 8 + (r() - 0.5) * 6], [1 + r() * 1.5, 0.02, 0.6 + r()], undefined, '#7aa0c0');
  // grape pergola on the west end
  for (const sz of [-1, 1]) b.box(m.beam, [-hw - 1.9, 1.3, sz * 1.6], [0.14, 2.6, 0.14]); b.box(m.beam, [-hw - 1.0, 2.6, 0], [2.3, 0.12, 3.6]);
  for (let i = 0; i < 10; i++) b.sph(m.leaf, [-hw - 0.3 - r() * 1.8, 2.72, -1.6 + r() * 3.2], [0.8, 0.3, 0.8], '#5a8a3a', true);
  b.pop();
  // fence + gate across the lane at the yard entrance (x 303.5), fence round the yard
  const fx = 303.5, fy = slopeY(fx), post = (x: number, z: number) => b.box(m.beam, [x, fy + 0.6, z], [0.14, 1.3, 0.14]);
  for (const s of [-1, 1]) { for (let z = 4.6; z <= 14; z += 2.35) { post(fx, s * z); if (z + 2.35 <= 14.1) for (const y of [0.45, 0.95]) b.box(m.wood, [fx, fy + y, s * (z + 1.17)], [0.05, 0.1, 2.35]); }
    for (let x = fx; x <= 345; x += 2.5) { post(x, s * 14); if (x + 2.5 <= 345) for (const y of [0.45, 0.95]) b.box(m.wood, [x + 1.25, fy + y, s * 14], [2.5, 0.1, 0.05]); } }
  b.box(m.beam, [fx, fy + 0.9, -4.6], [0.2, 1.8, 0.2]); b.box(m.beam, [fx, fy + 0.9, 4.6], [0.2, 1.8, 0.2]);
  b.push([fx, fy, 4.5], -1.2); for (const y of [0.35, 0.8, 1.25]) b.box(m.wood, [0, y, -2.1], [0.06, 0.12, 4.0]); b.box(m.wood, [0, 0.8, -2.1], [0.06, 0.12, 4.4], [0.35, 0, 0]); for (const z of [-0.1, -2.1, -4.0]) b.box(m.wood, [0, 0.8, z], [0.07, 1.1, 0.12]); b.pop();
  b.box(m.beam, [fx - 1.5, fy + 1.2, 6.2], [0.16, 2.4, 0.16]); b.box(toon('bresciaSign', {map: (require_sign()), ink: '#2a1a14'}), [fx - 1.5, fy + 2.2, 6.3], [2.1, 0.7, 0.08], [0, -0.5, 0]);
  return b.build();
}
const require_sign = () => signTex('BRESCIA', '#efe2c4', '#3a2418', '1769', 768, 256);

/** rod/wire iron: toon + a view-facing rim highlight (reads against a backlit wall on a phone) + charge emissive */
export const ROD_RIM = {col: {value: new THREE.Color('#ffe2b0')}, k: {value: 0.85}};
let rodMat: THREE.MeshToonMaterial | null = null;
export function rodIron() {
  if (rodMat) return rodMat;
  const m = toon('rodIron', {color: '#3a3850', ink: '#0e0c18'}); const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); sh.uniforms.uRimC = ROD_RIM.col; sh.uniforms.uRimK = ROD_RIM.k;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRimC; uniform float uRimK;')
      .replace('#include <dithering_fragment>', 'float rimF = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2); gl_FragColor.rgb += uRimC * rimF * uRimK;\n#include <dithering_fragment>'); };
  m.customProgramCacheKey = () => 'stormRodRim'; rodMat = m; return m;
}
/** the rod + wire + clamp + staples on wooden spacers + the dirt mound + the buried stake */
export function buildRod() {
  const m = mats(), b = new Builder(), z = BARN.z, X = ROD.x, r = RNG(9);
  const iron = rodIron(), spacer = toon('spacer', {color: '#e8dcc4', ink: '#4a3a2a'});
  // rod: thick shaft, collars, gilt point
  b.add(new THREE.CylinderGeometry(0.5 * 0.62, 0.5, 1, 12), iron, [X, (ROD.base + ROD.top) / 2, z], [ROD.r * 2.3, ROD.top - ROD.base, ROD.r * 2.3]);
  b.add(G.cone, m.gold, [X, ROD.top + (ROD.tip - ROD.top) / 2, z], [ROD.r * 2.6, ROD.tip - ROD.top, ROD.r * 2.6]);
  b.cyl(m.gold, [X, ROD.top, z], ROD.r * 1.5, 0.08);
  b.cyl(iron, [X, ROD.base + 0.55, z], ROD.r * 1.7, 0.09);
  // forged mounting: a socket on a saddle plate over the ridge cap, two iron straps bent down both roof slopes and bolted
  // into the ridge beam (bolt heads + square nuts), a second collar strap higher up the rod
  const ry = BARN.y + BARN.ridgeH;
  b.cyl(iron, [X, ROD.base + 0.12, z], ROD.r * 2.0, 0.34); b.box(iron, [X, ry + 0.14, z], [0.36, 0.05, 0.42]);
  for (const dx of [-0.11, 0.11]) { for (const sz of [-1, 1]) { const a = Math.atan2(BARN.ridgeH - BARN.eaveH, BARN.d / 2 + BARN.over), y0 = ry + 0.12, len = 0.75;
      b.box(iron, [X + dx, y0 - Math.sin(a) * len / 2, z + sz * Math.cos(a) * len / 2], [0.07, 0.025, len], [sz * a, 0, 0]);
      const bx = X + dx, by = y0 - Math.sin(a) * (len - 0.08), bz = z + sz * Math.cos(a) * (len - 0.08); b.cyl(iron, [bx, by + 0.02, bz], 0.03, 0.04); }
    b.cyl(iron, [X + dx, ry + 0.18, z], 0.035, 0.05); }
  b.box(iron, [X, ROD.base + 0.9, z], [0.14, 0.05, 0.14]);
  // wire: continuous polyline, standoffs on the ridge / roof edge, wooden spacers + iron staples on the wall
  const W = WIRE;
  b.line(iron, W.slice(0, -1), 0.02);
  for (let i = 1; i < 6; i++) { const p = W[i]; b.tube(iron, [p[0], p[1] - 0.18, p[2]], [p[0], p[1] - 0.03, p[2]], 0.014); b.add(G.torus, iron, p, [0.06, 0.06, 0.3], i < 3 ? [0, PI / 2, 0] : [0, 0, 0]); }
  const wx = W[8][0], wz = W[8][2];
  for (const y of [BARN.y + 0.8, BARN.y + 1.7, BARN.y + 2.6, BARN.y + 3.4]) { b.box(m.beam, [wx - 0.1, y, wz], [0.1, 0.08, 0.08], undefined, '#7a5a40'); b.add(G.cyl8, spacer, [wx - 0.05, y, wz], [0.1, 0.14, 0.1], [0, 0, PI / 2]); b.add(G.torus, iron, [wx, y, wz], [0.06, 0.06, 0.25], [PI / 2, 0, 0]); b.sph(iron, [wx - 0.01, y, wz - 0.06], 0.03); b.sph(iron, [wx - 0.01, y, wz + 0.06], 0.03); }
  // into the ground + the buried stake (below grade: only seen in the section cutaway)
  b.line(iron, [W[W.length - 3], W[W.length - 2], W[W.length - 1]], 0.02);
  const sx = STAKE[0], sy = STAKE[1], sz = STAKE[2]; b.cyl(iron, [sx, sy - 0.5, sz], 0.045, 1.0); b.add(G.cone, iron, [sx, sy - 1.1, sz], [0.09, 0.2, 0.09], [PI, 0, 0]); b.cyl(iron, [sx, sy - 0.05, sz], 0.07, 0.08); b.cyl(iron, [sx, sy + 0.02, sz], 0.06, 0.06);
  // turned dirt mound where the wire goes in, pebbles, grass tufts
  const dp = W[W.length - 3];
  for (let i = 0; i < 9; i++) { const a = r() * 6.28, rr = r() * 0.3; b.sph(m.dirt, [dp[0] + Math.cos(a) * rr, BARN.y + 0.0, dp[2] + Math.sin(a) * rr], [0.34, 0.14, 0.3], '#7a5a3e', true); }
  for (let i = 0; i < 10; i++) { const a = r() * 6.28, rr = 0.3 + r() * 0.4; b.sph(m.stone, [dp[0] + Math.cos(a) * rr, BARN.y + 0.02, dp[2] + Math.sin(a) * rr], [0.07 + r() * 0.06, 0.05, 0.08], '#c8b8a0', true); }
  for (let i = 0; i < 6; i++) { const a = r() * 6.28, rr = 0.5 + r() * 0.5, gx = dp[0] + Math.cos(a) * rr, gz = dp[2] + Math.sin(a) * rr; for (let k = 0; k < 5; k++) b.add(G.cone, m.leaf, [gx + (r() - 0.5) * 0.1, BARN.y + 0.1, gz + (r() - 0.5) * 0.1], [0.04, 0.22 + r() * 0.1, 0.04], [(r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6], '#6a9a3a'); }
  return b.build({inkMul: 1.15});
}

/** barn (static). cut = north wall removed (interior cutaway) */
export const Barn: React.FC<{cut?: boolean; yard?: boolean}> = ({cut = false, yard = true}) => { const g = useMemo(() => buildBarn({cut}), [cut]); return <><primitive object={g} />{yard && <Yard />}</>; };
/** the rod & wire. glow 0..1 = charged iron (blue-white emissive) */
export const LightningRod: React.FC<{glow?: number}> = ({glow = 0}) => {
  const g = useMemo(() => buildRod(), []);
  rodIron().emissive.set('#000000').lerp(new THREE.Color('#cfe6ff'), Math.min(1, glow));
  return <primitive object={g} />;
};
/** a loose rod (the new one the inventor hands over / the priest hammers on): local base at origin, +y up, 2 m */
export const LooseRod: React.FC<{p: V3; r?: V3; len?: number; k?: number}> = ({p, r = [0, 0, 0], len = 2, k = 1}) => {
  const g = useMemo(() => { const m = mats(), b = new Builder(), iron = toon('rodIron', {}); b.cyl(iron, [0, len / 2, 0], 0.035 * k, len); b.add(G.cone, m.gold, [0, len + 0.12 * k, 0], [0.09 * k, 0.24 * k, 0.09 * k]); b.cyl(m.gold, [0, len, 0], 0.05 * k, 0.05 * k); return b.build({inkMul: 1.2}); }, [len, k]);
  return <primitive object={g} position={p} rotation={r} />;
};
