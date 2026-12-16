// CAMERA v5 - continuous takes measured on top animated story Shorts.
//  - A take = one continuous camera between two edits. Its keys name a SUBJECT + SIZE (+ shot type); the framing of every key is
//    SOLVED ONCE from the subject (averaged over its hold) -> rock-steady holds, no breathing with the character's animation.
//    Moving subjects (shot 'follow' / function props / walkers) are re-solved per frame on a smoothed path.
//  - The camera state is (aim point L, az, el, log distance, fov, roll). Moves interpolate that state, so a push that also
//    re-aims (reference: ~60 % of moves) is the natural default; pan / whip rotate about the camera; fly follows waypoints.
//  - Ease: cubic-bezier(0.30, 0, 0.60, 1) (velocity peak 0.43, both ends eased). Snap / whip: velocity rises in ~5 frames to a
//    peak at ~0.25 of the move then settles like a critically damped operator ((1 + k y) e^-ky): front-loaded, no overshoot.
//  - Moves layer: a new move starts from wherever the previous one is (even mid-move), so overlapping keys stay C1-smooth.
//  - Holds never stop dead: a 3-6 %/s creep (push + lateral drift that keeps the incoming move's direction), ramped in.
//  - Keys keyed on a word ARRIVE (90 % of the travel) on the word's stressed syllable.
//  - No handheld noise, no jitter: everything is an analytic function of time.
//  - Exports per frame: camSpeed / motion (the reference's metric: % frame width / s; blur above 300), keyBox (screen box of the key
//    subject) + captionY (caption height that never covers it), sceneTime / timeScale (slow motion).
import * as THREE from 'three';

export const ASPECT = 9 / 16;
const D2R = Math.PI / 180, HW = 16 / 9;   // frame height in widths
import {shotAt, cl, type V3, TOTAL, oldF, realOf, span, shotEndReal, T, SHOT_REAL, END_REAL, setSceneClock, sceneTime, timeScale, WORDS_REAL, type WordRef} from '../core/clock';
import {stage, velocities} from '../core/staging';
import {computePose, PersonP} from '../chars/rig';
import {SK, LOOKS, CART_K} from '../chars/charparts';
import * as CP from '../chars/charparts';
import {TAKES, PROPS, KICKS, WHIPS, FLASHES} from '@story/takes';
import {SOLIDS} from '@story/solids';
import type {Size, Setup, Move, Take, Shot, Slow, Enter} from './takes_api';
export type {Size, Setup, Move, Take, Shot};
export {TAKES, PROPS, KICKS, WHIPS, FLASHES, oldF, realOf, span, shotEndReal, T, sceneTime, timeScale};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UPW = V(0, 1, 0);

// ======================================================================================================================
// characters (forward kinematics of the cut-out rig) - unchanged from v4
// ======================================================================================================================
// hat / big-hair framing boxes come from charparts (cast); unknown hats fall back to a generic box (never NaN)
const HAT_BOX: Record<string, [number, number]> = (CP as any).HAT_BOX ?? {fedora: [0.34, 1.4], boater: [0.3, 1.32], cloche: [0.33, 1.2], cap: [0.29, 1.15]};
const HAIR_BOX: Record<string, [number, number]> = (CP as any).HAIR_BOX ?? {};
const hatBox = (h: string): [number, number] => HAT_BOX[h] ?? [0.4, 1.5];
export type CharPts = {head: THREE.Vector3; top: THREE.Vector3; chin: THREE.Vector3; cheekL: THREE.Vector3; cheekR: THREE.Vector3; eyes: THREE.Vector3; mouth: THREE.Vector3;
  shoulders: THREE.Vector3; hips: THREE.Vector3; feet: THREE.Vector3; footL: THREE.Vector3; footR: THREE.Vector3; handL: THREE.Vector3; handR: THREE.Vector3; basket?: THREE.Vector3; rx: number};
/** same view / facing logic as Character in rig.tsx */
export function viewOf(c: PersonP, cam: THREE.Vector3, vel?: THREE.Vector3 | null) {
  const yaw = Math.atan2(cam.x - c.p[0], cam.z - c.p[2]);
  let view = (c.view && c.view !== 'auto' ? c.view : 'front') as 'front' | 'side' | 'back', dir = c.dir ?? 1;
  const sp = vel ? Math.hypot(vel.x, vel.z) : 0;
  if (vel && sp > 0.0015) {
    const vx = (vel.x * Math.cos(yaw) - vel.z * Math.sin(yaw)) / sp, vz = (vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw)) / sp;
    if (!c.view || c.view === 'auto') view = Math.abs(vx) > 0.6 ? 'side' : vz >= 0 ? 'front' : 'back';
    if (c.dir === undefined) dir = vx >= 0 ? 1 : -1;
  }
  if (view !== 'side' && c.dir === undefined) dir = 1;
  return {yaw, view, dir};
}
export function charPts(c: PersonP, f: number, cam: THREE.Vector3, vel?: THREE.Vector3 | null): CharPts {
  const L = LOOKS[c.who], S = L.scale ?? 1, hk = L.headK ?? 1;
  const {yaw, view, dir} = viewOf(c, cam, vel);
  const p = computePose(c, f, view, dir, cam), side = view === 'side', sg = side ? 1 : -1;
  const drop = (l: number[]) => SK.T * (1 - l[3]) * Math.cos(l[0]) + SK.S * Math.cos(l[0] + l[1]) + SK.FH;
  const hipY = Math.max(drop(p.lL), drop(p.lR)) + p.y, tr = -p.lean + p.tilt;
  const rot = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const add = (a: [number, number], b: [number, number]): [number, number] => [a[0] + b[0], a[1] + b[1]];
  const to: [number, number] = [p.x, hipY];
  const neck = add(to, rot(0, SK.NECK * p.tsy + p.sh * 0.6 + p.hy, tr)), ha = tr + p.hd;
  const head = add(neck, rot(0, SK.HC * hk, ha)), rx = SK.RX * hk, ry = SK.RY * hk;
  const hp = (x: number, y: number) => add(head, rot(x, y, ha));
  const hat = L.hat, hb = HAIR_BOX[L.hairStyle as string], hairTop = L.hairStyle === 'bun' ? ry + 0.09 * hk : hb ? Math.max(ry + 0.02, hb[0] * hk) : ry + 0.02;
  const topL = hat ? Math.max(hairTop, hatBox(hat)[0] * hk + (p.hat || 0)) : hairTop, wHalf = rx * Math.max(1.08, hat ? hatBox(hat)[1] : 1, hb ? hb[1] : 1);
  const turn = side ? 1.15 : p.turn;
  const shx = side ? [-0.025, 0.02] : [-SK.SX, SK.SX];
  const arm = (a: number[], s: number, x: number, st: number) => {
    const sh = add(to, rot(x, SK.SY * p.tsy + p.sh, tr)); let ang = tr + s * a[0];
    const el = add(sh, rot(0, -SK.UA * st, ang)); ang += s * a[1];
    const wr = add(el, rot(0, -SK.FA * st, ang)); ang += s * a[2];
    return add(wr, rot(0, -0.035, ang));
  };
  const hR = arm(p.aR, 1, shx[1], p.stR), hL = arm(p.aL, sg, shx[0], p.stL);
  const right = V(Math.cos(yaw), 0, -Math.sin(yaw)), sx = dir * S / Math.sqrt(p.sq), sy = S * p.sq;
  const W = (q: [number, number]) => V(c.p[0], c.p[1], c.p[2]).addScaledVector(right, q[0] * sx).add(V(0, q[1] * sy, 0));
  return {
    head: W(head), top: W(hp(0, topL)), chin: W(hp(0, -ry - 0.01)), cheekL: W(hp(-wHalf, 0)), cheekR: W(hp(wHalf, 0)),
    eyes: W(hp(turn * 0.12 * hk, 0.01)), mouth: W(hp(turn * 0.12 * hk, -0.105 * hk)),
    shoulders: W(add(to, rot(0, SK.SY, tr))), hips: W(to), feet: V(c.p[0], 0, c.p[2]),
    footL: W([-0.1, 0]), footR: W([0.1, 0]), handL: W(hL), handR: W(hR), basket: c.basket ? W([hR[0], hR[1] - 0.34]) : undefined, rx: wHalf * S,
  };
}

// ======================================================================================================================
// subjects
// ======================================================================================================================
// 'goldman' = character (first of that look); 'head:who' = face only; 'eye:who' = eye point (pov); 'hand:who' = right hand;
// 'arms:who' = head + both hands; 'cart:N', 'car:N', 'meter:N'; 'prop:name' = named prop (static or moving); 'pos:x,y,z,r'.
export const propBox = (k: string, arg: string, f?: number): [V3, V3] => {
  let def: any;
  if (k === 'prop') { def = (PROPS as any)[arg]; if (!def) throw new Error(`camera: prop '${arg}' is not in PROPS`); if (typeof def === 'function') def = def(f ?? 0); }
  else { const a = arg.split(',').map(Number); def = [[a[0], a[1], a[2]], a[3] ?? 0.3]; }
  const [p, r] = def; return [p, typeof r === 'number' ? [r, r, r] : r];
};
export const isMovingProp = (name: string) => typeof (PROPS as any)[name] === 'function';
type Sample = {pts: THREE.Vector3[]; anchor: THREE.Vector3; head?: CharPts; nChar: number; nObj: number; gaze?: V3 | 'cam'};
const cartBox = (c: {p: V3; ry?: number; sc?: number}) => { const r = c.ry ?? 0, o: THREE.Vector3[] = [], k = (c.sc ?? 1) * CART_K;
  for (const x of [-0.33 * k, 0.33 * k]) for (const z of [-0.24 * k, 0.24 * k]) for (const y of [0, 1.05 * k]) o.push(V(c.p[0] + x * Math.cos(r) + z * Math.sin(r), y, c.p[2] - x * Math.sin(r) + z * Math.cos(r)));
  return o; };
export function findPerson(st: ReturnType<typeof stage>, who: string) { return st.people.findIndex((p) => p.who === who); }
const splitSub = (s: string): [string, string] => (s.includes(':') ? [s.slice(0, s.indexOf(':')), s.slice(s.indexOf(':') + 1)] : ['char', s]);
/** key points of the subject list at one instant (old frame f) seen from roughly `cam` */
export function sampleAt(sub: string[], size: Size, f: number, cam: THREE.Vector3): Sample {
  const st = stage(f), vel = velocities(f, st), pts: THREE.Vector3[] = []; let anchor = V(0, 0, 0), na = 0, head: CharPts | undefined, nChar = 0, nObj = 0, gaze: V3 | 'cam' | undefined;
  const big = size === 'FS' || size === 'WS' || size === 'EWS', mid = size === 'MS';
  for (const s of sub) {
    const [k, arg] = splitSub(s);
    if (k === 'char' || k === 'hand' || k === 'arms' || k === 'head' || k === 'eye') {
      const i = findPerson(st, arg); if (i < 0) continue;
      const q = charPts(st.people[i], f, cam, vel[i]);
      { const rc = q.head.clone().sub(cam).cross(UPW); if (q.cheekR.clone().sub(q.cheekL).dot(rc) < 0) { const t = q.cheekL; q.cheekL = q.cheekR; q.cheekR = t; } }
      if (k === 'eye') { pts.push(q.eyes.clone()); anchor.add(q.eyes); na++; continue; }
      if (k === 'hand') { pts.push(q.handR.clone().add(V(0, 0.08, 0)), q.handR.clone().add(V(0, -0.06, 0))); if (q.basket) pts.push(q.basket.clone().add(V(0.17, 0, 0)), q.basket.clone().add(V(-0.17, -0.02, 0)));
        const c = q.basket ? q.handR.clone().lerp(q.basket, 0.5) : q.handR; anchor.add(c); na++; nObj++; continue; }
      nChar++; if (!head) { head = q; gaze = st.people[i].gaze; }
      pts.push(q.top, q.chin, q.cheekL, q.cheekR);
      if (k === 'arms') { const S = LOOKS[st.people[i].who].scale ?? 1, r = q.cheekR.clone().sub(q.cheekL).setY(0).normalize();
        pts.push(q.top.clone().addScaledVector(r, 0.55 * S).add(V(0, 0.2 * S, 0)), q.top.clone().addScaledVector(r, -0.55 * S).add(V(0, 0.2 * S, 0)), q.hips.clone().addScaledVector(r, 0.46 * S), q.hips.clone().addScaledVector(r, -0.46 * S)); }
      if (k !== 'head' && mid && sub.length > 1) pts.push(q.hips);
      if (k !== 'head' && big) { const S = LOOKS[st.people[i].who].scale ?? 1, r = V(q.cheekR.x - q.cheekL.x, 0, q.cheekR.z - q.cheekL.z).normalize().multiplyScalar(0.3 * S);
        pts.push(q.feet.clone().add(r), q.feet.clone().sub(r), q.hips.clone().add(r), q.hips.clone().sub(r)); }
      anchor.add(q.head); na++;
    } else if (k === 'car') { const c = st.cars[+arg]; if (!c) continue; const r = c.ry ?? 0;
      for (const x of [-2.1, 2.1]) for (const z of [-0.9, 0.9]) for (const y of [0, 1.66]) pts.push(V(c.p[0] + x * Math.cos(r) + z * Math.sin(r), y, c.p[2] - x * Math.sin(r) + z * Math.cos(r)));
      anchor.add(V(c.p[0], 0.9, c.p[2])); na++; nObj++;
    } else if (k === 'meter') { const c = st.meters[+arg]; if (!c) continue;
      for (const y of [0, 1.45]) for (const d of [-0.14, 0.14]) pts.push(V(c.p[0] + d, y, c.p[2]), V(c.p[0], y, c.p[2] + d));
      anchor.add(V(c.p[0], 1.0, c.p[2])); na++; nObj++;
    } else if (k === 'cart') { const c = st.carts[+arg]; if (!c) continue; pts.push(...cartBox(c)); anchor.add(V(c.p[0], 0.55 * (c.sc ?? 1) * CART_K, c.p[2])); na++; nObj++; }
    else { const [p, h] = propBox(k, arg, f);
      for (const d of [[h[0], 0, 0], [-h[0], 0, 0], [0, h[1], 0], [0, -h[1], 0], [0, 0, h[2]], [0, 0, -h[2]]]) pts.push(V(p[0] + d[0], p[1] + d[1], p[2] + d[2]));
      anchor.add(V(...p)); na++; nObj++; }
  }
  if (na) anchor.multiplyScalar(1 / na);
  return {pts, anchor, head, nChar, nObj, gaze};
}

// ======================================================================================================================
// framing solver
// ======================================================================================================================
type Rect = [number, number, number, number]; // NDC x0, x1, y0, y1 (y up)
const SINGLE: Partial<Record<Size, [number, number]>> = {ECU: [1.0, 0.95], CU: [0.8, 0.85], MCU: [0.6, 0.8], MS: [0.46, 0.76]};
const RECT_SINGLE_BIG: Partial<Record<Size, Rect>> = {FS: [-0.8, 0.8, -0.8, 0.7], WS: [-0.5, 0.5, -0.62, 0.1], EWS: [-0.3, 0.3, -0.5, -0.1]};
const RECT_GROUP: Record<Size, Rect> = {ECU: [-0.95, 0.95, -0.45, 0.85], CU: [-0.86, 0.86, -0.5, 0.8], MCU: [-0.76, 0.76, -0.45, 0.78], MS: [-0.66, 0.66, -0.6, 0.74],
  FS: [-0.8, 0.8, -0.82, 0.72], WS: [-0.48, 0.48, -0.6, 0.3], EWS: [-0.3, 0.3, -0.45, 0.15]};
/** object width as a fraction of the frame width per size (macro / xray / top / object-only framings) */
const OBJ_W: Record<Size, number> = {ECU: 0.72, CU: 0.56, MCU: 0.44, MS: 0.34, FS: 0.26, WS: 0.18, EWS: 0.1};
/** vertical band (NDC) the KEY object must stay in: 18-58 % of frame height from the top (common flaw: caption on the object) */
const KEY_BAND: [number, number] = [-0.16, 0.64];
function objRect(size: Size, shot: Shot, sx = 0, sy = 0, zoom = 1): Rect {
  // x: the object's width share per size; y: the band the object must stay in (the solver fits whichever binds)
  const w = Math.min(0.98, OBJ_W[size] * (shot === 'xray' ? 1.2 : 1) * zoom), big = size === 'FS' || size === 'WS' || size === 'EWS';
  const band: [number, number] = shot === 'xray' ? [-0.25, 0.75] : shot === 'top' ? [-0.3, 0.7] : shot === 'macro' || !big ? KEY_BAND : size === 'FS' ? [-0.55, 0.9] : [-0.45, 0.6];
  const k = big ? 1 : Math.min(1, 0.4 + w);   // small sizes: a tighter band keeps squat objects centred high
  const yc = (band[0] + band[1]) / 2, hh = (band[1] - band[0]) / 2 * k;
  return [-w + sx, w + sx, yc - hh + sy, yc + hh + sy];
}
function rectFor(size: Size, single: boolean, k: number, sx = 0, sy = 0): Rect {
  let r: Rect;
  if (single && SINGLE[size]) { const [hw, top] = SINGLE[size]!; r = [-hw, hw, top - 6, top]; return [r[0] * k + sx, r[1] * k + sx, r[2] + sy, r[3] + sy]; }
  r = (single && RECT_SINGLE_BIG[size]) || RECT_GROUP[size];
  const cx = (r[0] + r[1]) / 2 + sx, cy = (r[2] + r[3]) / 2 + sy, hx = (r[1] - r[0]) / 2 * k, hy = (r[3] - r[2]) / 2 * k;
  return [cx - hx, cx + hx, cy - hy, cy + hy];
}
const ARMS: Partial<Record<Size, Rect>> = {CU: [-0.97, 0.97, -1.2, 0.9], MCU: [-0.96, 0.96, -1.0, 0.86], MS: [-0.9, 0.9, -0.66, 0.84], FS: [-0.7, 0.7, -0.35, 0.82]};
function rectArms(size: Size, k: number, sx = 0, sy = 0): Rect {
  const r = ARMS[size] ?? RECT_GROUP[size], cx = (r[0] + r[1]) / 2 + sx, cy = (r[2] + r[3]) / 2 + sy, hx = (r[1] - r[0]) / 2 * k, hy = (r[3] - r[2]) / 2 * k;
  return [cx - hx, cx + hx, cy - hy, cy + hy];
}
export type Basis = {fwd: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3};
/** camera basis for a direction FROM the subject (az, el in deg). Robust at el = +-90 (top-down): screen-up = the az direction */
export const basis = (az: number, el: number): Basis => {
  const u = V(Math.sin(az * D2R) * Math.cos(el * D2R), Math.sin(el * D2R), Math.cos(az * D2R) * Math.cos(el * D2R));
  const fwd = u.clone().negate(), right = V(Math.cos(az * D2R), 0, -Math.sin(az * D2R)), up = right.clone().cross(fwd).normalize();
  return {fwd, right, up};
};
/** camera position that puts the points' bounding box tightly into rect, orientation fixed by the basis */
export function solveFit(pts: THREE.Vector3[], anchor: THREE.Vector3, B: Basis, fov: number, r: Rect, alignTop = false, clear = 0.25) {
  const Tt = Math.tan(fov * D2R / 2), a = pts.map((p) => { const d = p.clone().sub(anchor); return [d.dot(B.right), d.dot(B.up), d.dot(B.fwd)]; });
  const zmin = Math.min(...a.map((q) => q[2])), zmean = a.reduce((s, q) => s + q[2], 0) / a.length;
  let d = 3, ox = 0, oy = 0;
  for (let it = 0; it < 18; it++) {
    d = Math.max(d, clear - zmin);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const q of a) { const z = q[2] + d, nx = (q[0] - ox) / (z * Tt * ASPECT), ny = (q[1] - oy) / (z * Tt); x0 = Math.min(x0, nx); x1 = Math.max(x1, nx); y0 = Math.min(y0, ny); y1 = Math.max(y1, ny); }
    const s = Math.max((x1 - x0) / (r[1] - r[0]), (y1 - y0) / (r[3] - r[2]));
    const zc = zmean + d;
    ox += ((x0 + x1) / 2 - (r[0] + r[1]) / 2) * zc * Tt * ASPECT; oy += (alignTop ? y1 - r[3] : (y0 + y1) / 2 - (r[2] + r[3]) / 2) * zc * Tt;
    d = (zc * s) - zmean;
  }
  d = Math.max(d, clear - zmin);
  const C = anchor.clone().addScaledVector(B.fwd, -d).addScaledVector(B.right, ox).addScaledVector(B.up, oy);
  return {C, d, L: anchor.clone().addScaledVector(B.right, ox).addScaledVector(B.up, oy)};
}

// ======================================================================================================================
// ease profiles
// ======================================================================================================================
type Prof = {pos: (u: number) => number; u90: number; u97: number; peak: number};
const bez = (x1: number, y1: number, x2: number, y2: number) => {
  const B = (a: number, b: number, u: number) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  return (x: number) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (B(x1, x2, m) < x) lo = m; else hi = m; } return B(y1, y2, (lo + hi) / 2); };
};
const tabulate = (pos: (u: number) => number, peak: number): Prof => {
  let u90 = 1, u97 = 1; for (let i = 0; i <= 2000; i++) { const u = i / 2000, p = pos(u); if (p >= 0.9 && u90 === 1) u90 = u; if (p >= 0.97) { u97 = u; break; } }
  return {pos, u90, u97, peak};
};
/** standard reference ease: cubic-bezier(0.30, 0, 0.60, 1) - velocity peak at 0.43, plateau 0.25-0.6, slightly longer settle */
const STD = tabulate(bez(0.30, 0, 0.60, 1), 0.43);
/** snap / whip: sin^2 rise to the peak at p, then a critically damped settle (1 + k y) e^(-k y) (exponential tail, no overshoot) */
const snapCache = new Map<number, Prof>();
function snapProf(p = 0.25): Prof {
  p = cl(p, 0.12, 0.4); const c = snapCache.get(p); if (c) return c;
  const k = 6.2, N = 600, v: number[] = [];
  for (let i = 0; i < N; i++) { const x = (i + 0.5) / N; v.push(x < p ? Math.sin(Math.PI / 2 * x / p) ** 2 : (1 + k * (x - p) / (1 - p)) * Math.exp(-k * (x - p) / (1 - p))); }
  const cum = [0]; for (let i = 0; i < N; i++) cum.push(cum[i] + v[i]);
  const tot = cum[N];   // the tail is cut at x = 1 where the speed is 1.5 % of the peak (the hold creep takes over)
  const pos = (u: number) => { if (u <= 0) return 0; if (u >= 1) return 1; const fi = u * N, i = Math.floor(fi); return (cum[i] + (cum[Math.min(N, i + 1)] - cum[i]) * (fi - i)) / tot; };
  const prof = tabulate(pos, p); snapCache.set(p, prof); return prof;
}

// ======================================================================================================================
// takes runtime
// ======================================================================================================================
/** yawUp: screen-up azimuth used near straight-down / straight-up views (top-down shots keep their orientation, no spin) */
export type State = {L: THREE.Vector3; az: number; el: number; d: number; fov: number; roll: number; yawUp?: number};
const posOf = (S: State) => S.L.clone().addScaledVector(basis(S.az, S.el).fwd, -S.d);
const angLerp = (a: number, b: number, e: number) => { const d = ((b - a) % 360 + 540) % 360 - 180; return a + d * e; };
type KeyRT = {s: Setup; shot: Shot; mode: Move; i: number; ts: number; te: number; arr: number; t97: number; dur: number; prof: Prof; hold1: number;
  dyn: boolean; creep: number; drift: number; cls: string; st?: State; P0?: THREE.Vector3; warn: string[]};
type TakeRT = {name: string; t0: number; t1: number; ks: KeyRT[]; enter?: Enter; take: Take; line?: [string, string]};
const FOV_DEF: Record<Size, number> = {ECU: 46, CU: 42, MCU: 48, MS: 60, FS: 60, WS: 60, EWS: 50};
const CREEP_DEF: Record<Shot, number> = {normal: 5, macro: 2.2, top: 3.5, xray: 1.8, pov: 3.0, ots: 4.0, follow: 0};
const DOF: Record<Size, number> = {ECU: 30, CU: 28, MCU: 22, MS: 17, FS: 12, WS: 7, EWS: 3};
const DOF_SHOT: Partial<Record<Shot, number>> = {macro: 34, xray: 2, top: 9};
const GLIDES: Move[] = ['glide', 'push', 'pull', 'arc', 'tilt', 'crane', 'snap', 'pullpush'];

// ---- slow motion: scene clock built from the raw take starts (no dependency on the staging spans) ----
const rawT0 = TAKES.map((t) => t.keys[0].at);
type SlowRT = {a: number; b: number; r: number; s: number; c: number; t0: number; t1: number};
const atOf = (x: any) => (typeof x === 'number' ? x : x.t);
const SLOWS: SlowRT[] = TAKES.flatMap((t, i) => (t.slow ?? []).map((q: Slow) => {
  const a = atOf(q.at), b = a + q.dur, r = Math.min(q.ramp ?? 0.2, q.dur / 2), s = cl(q.speed, 0.02, 1);
  const anc = q.anchor === undefined || q.anchor === 'start' ? a : q.anchor === 'end' ? b : atOf(q.anchor);
  return {a, b, r, s, c: anc, t0: rawT0[i], t1: i + 1 < TAKES.length ? rawT0[i + 1] : 1e9};
}));
const rampI = (x: number) => { x = cl(x); return x * x * x - x * x * x * x / 2; };   // integral of smoothstep
const lostOf = (q: SlowRT, t: number) => {   // integral of (1 - speed) from q.a to t
  const k = 1 - q.s, m = q.b - q.a - 2 * q.r; if (t <= q.a) return 0;
  let v = q.r * rampI((t - q.a) / q.r); if (t <= q.a + q.r) return k * v;
  v = q.r / 2 + Math.min(t - q.a - q.r, m); if (t <= q.b - q.r) return k * v;
  return k * (q.r / 2 + m + q.r / 2 - q.r * rampI(1 - Math.min(1, (t - q.b + q.r) / q.r)));
};
const sceneOf = (rt: number) => { let t = rt; for (const q of SLOWS) if (rt >= q.t0 && rt < q.t1) t -= lostOf(q, rt) - lostOf(q, q.c); return t; };
const scaleOf = (rt: number) => { let s = 1; for (const q of SLOWS) { if (rt < q.a || rt > q.b) continue; const x = Math.min((rt - q.a) / q.r, (q.b - rt) / q.r, 1), e = x * x * (3 - 2 * x); s -= (1 - q.s) * e; } return Math.max(0.02, s); };
if (SLOWS.length) setSceneClock(sceneOf, scaleOf); else setSceneClock(null, null);

// ---- reference rhythm fill: a v5 take with a hold > 2 s gets a gentle push x1.22 that re-aims (tilt or slide), arriving on the
// stressed syllable of a content word in the gap -> 5-6 moves / 10 s, holds 0.6-0.9 s. Off with take.fill = false. ----
const STOP = new Set('the a an and or but of to in on at for with is was it its it\'s he she they you your his her their this that then so as by from be been are were had has have i we my me him them just not no all one into up out over'.split(' '));
const normW = (x: string) => x.toLowerCase().replace(/[^a-z']/g, '');
function fillKeys(t: Take, ti: number): Setup[] {
  const ks = t.keys; if (t.fill === false || !ks.some((k) => v5(k))) return ks;
  const end = ti + 1 < TAKES.length ? TAKES[ti + 1].keys[0].at : END_REAL, out: Setup[] = [];
  ks.forEach((k, j) => {
    out.push(k);
    const sh = k.shot ?? 'normal'; if (sh === 'pov' || sh === 'follow' || sh === 'macro' || sh === 'xray' || sh === 'ots' || k.tripod) return;
    const nx = ks[j + 1], gapEnd = nx ? nx.at - 0.93 * (nx.dur ?? 1.2) : end, a = k.at + (j ? 0 : 0.3);
    if (gapEnd - a < 2.1) return;
    let at = a + (gapEnd - a) * 0.5 + 0.45, best = Infinity;   // arrival: nearest content-word stress to the middle of the gap
    for (let i = 0; i < WORDS_REAL.length; i++) { const wd = WORDS_REAL[i]; const x = normW(wd[0]); if (STOP.has(x) || x.length < 4) continue;
      const tt = wd[1] + 0.03, dd = Math.abs(tt - at); if (tt > a + 1.0 && tt < gapEnd - 0.5 && dd < best) { best = dd; at = tt; } }
    if (!(at > a + 1.0 && at < gapEnd - 0.4)) return;
    const flip = (j + ti) % 2 ? 1 : -1;
    out.push({...k, at, word: undefined, move: 'push', dur: 1.1, zoom: (k.zoom ?? 1) * 1.22, sx: (k.sx ?? 0) + (sh === 'top' ? 0 : 0.06 * flip),
      el: Number.isNaN(k.el) ? k.el : k.el + (sh === 'top' ? 0 : flip > 0 ? -3 : 2), why: 'rhythm fill (auto)', v5: true, auto: true} as any);
  });
  return out;
}

// ---- take timeline ----
const t0Of = (t: Take) => (SHOT_REAL[t.name] !== undefined && Math.abs(SHOT_REAL[t.name] - t.keys[0].at) < 1e-6 ? span(t.name)[0] : t.keys[0].at);
const v5 = (s: Setup) => !!s.word || Number.isNaN(s.az) || (s as any).v5 || s.shot !== undefined;
function buildTakes(): TakeRT[] {
  const out: TakeRT[] = [];
  TAKES.forEach((t, ti) => {
    t = {...t, keys: fillKeys(t, ti)};
    const T0 = t0Of(t), T1 = ti + 1 < TAKES.length ? t0Of(TAKES[ti + 1]) : END_REAL + 1 / 30;
    const ks: KeyRT[] = []; let paz = 0, pel = -6;
    t.keys.forEach((k0, j) => {
      const shot: Shot = k0.shot ?? 'normal', isV5 = v5(k0);
      const s: Setup = {...k0, az: Number.isNaN(k0.az) ? (shot === 'top' ? paz : paz) : k0.az, el: Number.isNaN(k0.el) ? (shot === 'top' ? 90 : shot === 'xray' ? 0 : shot === 'macro' ? 6 : j === 0 ? -3 : pel) : k0.el};
      if (Number.isNaN(s.fov)) s.fov = shot === 'pov' ? 75 : shot === 'macro' ? 70 : shot === 'xray' ? 32 : shot === 'top' ? 60 : FOV_DEF[s.size];
      paz = s.az; pel = shot === 'top' ? pel : s.el;
      const warn: string[] = [];
      const mode: Move = (s.move ?? 'glide') as Move;
      const prof = mode === 'snap' || mode === 'whip' ? snapProf(s.peak ?? 0.22) : STD;
      let dur = s.dur ?? (mode === 'snap' ? 0.75 : mode === 'whip' ? 0.5 : mode === 'fly' ? 1.7 : mode === 'pan' ? 1.0 : 1.2);
      let ts: number;
      if (j === 0) ts = T0;
      else if (!isV5) ts = s.at - (s.lead ?? 0.15);        // legacy K(): `at` = word time, the move starts `lead` before it
      else ts = s.at - prof.u90 * dur;                     // v5: 90 % of the travel lands ON `at` (the stressed syllable)
      // too little room before the arrival word: shorten the move (arrival stays ON the word), never below 0.45 s
      const lo = j === 0 ? T0 : Math.max(T0 + 0.05, ks[j - 1].ts + 0.15);
      if (j > 0 && ts < lo) { const d2 = isV5 ? Math.max(0.45, (s.at - lo) / prof.u90) : dur; warn.push(`only ${(s.at - lo).toFixed(2)} s before the arrival: move shortened ${dur.toFixed(2)} -> ${d2.toFixed(2)} s`); dur = d2; ts = isV5 ? s.at - prof.u90 * dur : lo; if (ts < lo) ts = lo; }
      const te = j === 0 ? T0 : ts + dur, arr = j === 0 ? T0 : ts + prof.u90 * dur;
      const creep = s.creep ?? CREEP_DEF[shot];
      ks.push({s, shot, mode, i: j, ts, te, arr, t97: j === 0 ? T0 : ts + prof.u97 * dur, dur, prof, hold1: T1, dyn: false, creep, drift: s.drift ?? (j % 2 ? 1 : -1), cls: j === 0 ? 'start' : mode, warn});
    });
    for (let j = 0; j < ks.length; j++) ks[j].hold1 = j + 1 < ks.length ? Math.max(ks[j].arr + 0.2, ks[j + 1].ts) : T1;
    out.push({name: t.name, t0: T0, t1: T1, ks, enter: t.enter, take: t, line: t.line});
  });
  return out;
}
export const TK: TakeRT[] = buildTakes();
const takeIdx = (rt: number) => { let i = 0; while (i + 1 < TK.length && TK[i + 1].t0 <= rt + 1e-6) i++; return i; };
const takeAt = (rt: number) => TK[takeIdx(rt)];

// ---- key framing (solved once per key; per frame for moving subjects) ----
const SMALL_SHOTS: Shot[] = ['macro', 'xray'];
function solveRaw(k: KeyRT, rt: number, f: number, guess: THREE.Vector3 | null, prevP: THREE.Vector3 | null, smp0?: Sample): State {
  const s = k.s, shot = k.shot;
  const B = basis(s.az, s.el);
  const g = guess ?? (() => { const q = sampleAt(s.sub, s.size, f, V(0, 1, 12)); return q.anchor.clone().addScaledVector(B.fwd, -3); })();
  const smp = smp0 ?? sampleAt(s.sub, s.size, f, g);
  if (!smp.pts.length) return {L: g.clone().addScaledVector(B.fwd, 3), az: s.az, el: s.el, d: 3, fov: s.fov, roll: s.roll ?? 0};
  if (shot === 'pov') {
    const from = s.from ?? 'pos:0,1,0', [fk, fa] = splitSub(from), E = sampleAt([fk === 'char' ? 'eye:' + fa : from], 'CU', f, smp.anchor).anchor;
    const dir = smp.anchor.clone().sub(E).normalize(), P = E.clone().addScaledVector(dir, fk === 'pos' ? 0 : 0.3);   // just in front of the eyes: own head stays behind the lens
    return stateFrom(P, smp.anchor, s.fov, s.roll ?? 0, s.az);
  }
  if (shot === 'ots') {
    const who = (s.from ?? '').replace(/^(char|head|eye):/, ''), A = sampleAt(['head:' + who], 'CU', f, g);
    if (!A.head) return solveRaw({...k, shot: 'normal'}, rt, f, guess, prevP, smp);
    const S = (LOOKS as any)[who]?.scale ?? 1;
    const h = smp.anchor.clone().sub(A.anchor).setY(0).normalize(), perp = V(-h.z, 0, h.x);
    const side = s.side ?? (prevP ? (prevP.clone().sub(A.anchor).dot(perp) >= 0 ? 1 : -1) : 1);
    const P = A.anchor.clone().addScaledVector(h, -1.1 * S).addScaledVector(perp, side * 0.62 * S).add(V(0, 0.08, 0));   // shoulder fills ~1/4 of the frame edge
    const D = smp.anchor.distanceTo(P), frac = {ECU: 0.6, CU: 0.48, MCU: 0.36, MS: 0.27, FS: 0.18, WS: 0.12, EWS: 0.08}[s.size];
    const headW = smp.head ? smp.head.cheekR.distanceTo(smp.head.cheekL) : 0.5, tv = cl(headW / (2 * D * frac * ASPECT), Math.tan(12 * D2R), Math.tan(36 * D2R)), fov = 2 * Math.atan(tv) / D2R;
    const st0 = stateFrom(P, smp.anchor, fov, s.roll ?? 0, s.az), Bb = basis(st0.az, st0.el);
    const xo = (s.sx ?? side * 0.3) * D * tv * ASPECT, yo = (s.sy ?? 0.32) * D * tv;   // subject on the far side of the shoulder, eyes high
    return stateFrom(P, smp.anchor.clone().addScaledVector(Bb.right, -xo).addScaledVector(Bb.up, -yo), fov, s.roll ?? 0, s.az);
  }
  const arms = s.sub.length === 1 && s.sub[0].startsWith('arms:');
  const single = smp.nChar === 1 && smp.nObj === 0 && s.sub.length === 1 && !arms;
  const objOnly = smp.nChar === 0 && smp.nObj > 0;
  let sx = s.sx;
  if (sx === undefined && single && smp.head && Array.isArray(smp.gaze) && (s.size === 'MS' || s.size === 'MCU' || s.size === 'CU')) {
    const gz = V(...(smp.gaze as V3)).sub(smp.head.head).dot(B.right); if (Math.abs(gz) > 0.3) sx = -0.12 * Math.sign(gz);   // looking room: eyeline continuity
  }
  const r = shot === 'macro' || shot === 'xray' || shot === 'top' || (objOnly && (shot as string) !== 'follow') ? objRect(s.size, shot, sx ?? 0, s.sy ?? 0, s.zoom ?? 1)
    : arms ? rectArms(s.size, s.zoom ?? 1, sx ?? 0, s.sy ?? 0) : rectFor(s.size, single, s.zoom ?? 1, sx ?? 0, s.sy ?? 0);
  const {L, d} = solveFit(smp.pts, smp.anchor, B, s.fov, r, single && !!SINGLE[s.size] && shot !== 'top', SMALL_SHOTS.includes(shot) || objOnly ? 0.015 : 0.25);
  return {L, az: s.az, el: s.el, d, fov: s.fov, roll: s.roll ?? 0, yawUp: s.az};
}
export function stateFrom(P: THREE.Vector3, L: THREE.Vector3, fov: number, roll: number, azHint: number): State {
  const u = P.clone().sub(L), d = Math.max(1e-4, u.length()); u.multiplyScalar(1 / d);
  // exactly vertical: the azimuth is undefined -> the hint. The screen orientation near vertical is carried by yawUp.
  const el = Math.asin(cl(u.y, -1, 1)) / D2R, az = Math.abs(u.y) > 0.99999 ? azHint : Math.atan2(u.x, u.z) / D2R;
  return {L: L.clone(), az, el, d, fov, roll, yawUp: azHint};
}
// ---- solid avoidance: a key whose camera sits inside a wall / car, or whose view of the subject is blocked, moves the
// camera body forward along the view (to just in front of the blocker) and widens the lens to keep the same framing ----
type SBox = [number, number, number, number, number, number, string];
const inBox = (p: THREE.Vector3, b: SBox, m = 0) => p.x > b[0] - m && p.x < b[1] + m && p.y > b[2] - m && p.y < b[3] + m && p.z > b[4] - m && p.z < b[5] + m;
function avoidSolids(S: State, k: KeyRT, targets: THREE.Vector3[] = []): State {
  const L = S.L, P = posOf(S), fw = basis(S.az, S.el).fwd, N = 60;
  let clearT = 1;   // share of the camera distance that is clear on every ray subject -> camera
  for (const T0 of [L, ...targets.slice(0, 8)]) {
    const solids = (SOLIDS as SBox[]).filter((b) => !inBox(T0, b, 0.05) && !inBox(L, b, 0.05));
    const mg = Math.min(0.12, 0.2 * S.d);   // macros sit centimetres above a surface: the margin scales with the distance
    for (let i = 1; i <= N; i++) { const q = T0.clone().lerp(P, i / N); if (q.y < 0.02 || solids.some((b) => inBox(q, b, mg))) {
      const dq = q.clone().sub(P).dot(fw); clearT = Math.min(clearT, Math.max(0, (S.d - dq) / S.d) * 0.97); break; } }   // camera must sit in front of q
  }
  if (clearT >= 1) return S;
  const d2 = Math.max(0.05, S.d * clearT * 0.97), fov2 = 2 * Math.atan(Math.tan(S.fov * D2R / 2) * S.d / d2) / D2R;
  if (fov2 > 84) { k.warn.push(`camera blocked by a solid ${((1 - clearT) * S.d).toFixed(1)} m in front of it and the lens can't widen enough - re-angle this key`); return S; }
  k.warn.push(`camera moved ${(S.d - d2).toFixed(1)} m forward out of a solid / past a blocker, lens ${S.fov.toFixed(0)} -> ${fov2.toFixed(0)} deg`);
  return {...S, d: d2, fov: fov2};
}
/** subject sample averaged over the key's hold (static subjects) - characters' gestures don't move the camera */
function holdSample(k: KeyRT, guess: THREE.Vector3): {smp: Sample; moved: number; f0: number} {
  const a = k.arr, b = Math.max(a + 1 / 30, Math.min(k.hold1, a + 2.5)), N = 5; let out: Sample | null = null, n = 0, first: THREE.Vector3 | null = null, last: THREE.Vector3 | null = null;
  const sh0 = shotAt(oldF(a)).name;
  for (let i = 0; i < N; i++) { const t = a + (b - a) * i / (N - 1); if (shotAt(oldF(t)).name !== sh0) continue; const q = sampleAt(k.s.sub, k.s.size, oldF(t), guess); if (!q.pts.length) continue;
    if (!first) first = q.anchor.clone(); last = q.anchor.clone();
    if (!out) { out = {...q, pts: q.pts.map((p) => p.clone()), anchor: q.anchor.clone()}; n = 1; continue; }
    if (q.pts.length !== out.pts.length) continue; q.pts.forEach((p, j) => out!.pts[j].add(p)); out.anchor.add(q.anchor); n++; }
  if (!out) return {smp: sampleAt(k.s.sub, k.s.size, oldF(a), guess), moved: 0, f0: oldF(a)};
  out.pts.forEach((p) => p.multiplyScalar(1 / n)); out.anchor.multiplyScalar(1 / n);
  return {smp: out, moved: first && last ? first.distanceTo(last) : 0, f0: oldF(a)};
}
const keyCache = new Map<string, State>();
function prevKeyP(tk: TakeRT, j: number): THREE.Vector3 | null { if (j === 0) { const i = TK.indexOf(tk); if (i <= 0) return null; const p = TK[i - 1]; return posOf(staticState(p, p.ks.length - 1)); } return posOf(staticState(tk, j - 1)); }
function staticState(tk: TakeRT, j: number): State {
  const ck = tk.name + '#' + j, c = keyCache.get(ck); if (c) return c;
  const k = tk.ks[j], B = basis(k.s.az, k.s.el);
  const g0 = sampleAt(k.s.sub, k.s.size, oldF(k.arr), V(0, 1, 12)), guess = g0.anchor.clone().addScaledVector(B.fwd, -3);
  const prevP = k.shot === 'ots' && k.s.side === undefined ? prevKeyP(tk, j) : null;
  if (k.s.tripod && j > 0) {   // tripod: stay at the previous key's position, re-aim at this subject (screen offset sx / sy kept)
    const Pp = posOf(staticState(tk, j - 1)), hs0 = holdSample(k, Pp), Bt = basis(k.s.az, k.s.el), D = Pp.distanceTo(hs0.smp.anchor), tv = Math.tan(k.s.fov * D2R / 2);
    let S = stateFrom(Pp, hs0.smp.anchor, k.s.fov, k.s.roll ?? 0, k.s.az); const Bb = basis(S.az, S.el);
    S = stateFrom(Pp, hs0.smp.anchor.clone().addScaledVector(Bb.right, -(k.s.sx ?? 0) * D * tv * ASPECT).addScaledVector(Bb.up, -(k.s.sy ?? 0) * D * tv), k.s.fov, k.s.roll ?? 0, k.s.az);
    void Bt; k.dyn = hs0.moved > 0.25; k.st = S; keyCache.set(ck, S); return S;
  }
  let hs = holdSample(k, guess), S = solveRaw(k, k.arr, hs.f0, guess, prevP, k.shot === 'pov' || k.shot === 'ots' ? undefined : hs.smp);
  hs = holdSample(k, posOf(S)); S = solveRaw(k, k.arr, hs.f0, posOf(S), prevP, k.shot === 'pov' || k.shot === 'ots' ? undefined : hs.smp);   // 2nd pass: cut-outs face the real camera
  // never under the floor: raise the camera angle until the lens is >= 0.3 m up (macros: 1.5 cm)
  const minY = SMALL_SHOTS.includes(k.shot) ? 0.015 : 0.3;
  for (let el = k.s.el + 2; posOf(S).y < minY && el <= 88 && k.shot !== 'pov' && k.shot !== 'ots' && k.shot !== 'top'; el += 2) {
    k.s = {...k.s, el}; S = solveRaw(k, k.arr, hs.f0, posOf(S), prevP, hs.smp); if (posOf(S).y >= minY) k.warn.push(`camera below the floor: el raised to ${el}`); }
  if (k.shot !== 'pov' && k.shot !== 'top') {
    // blocked (camera in a wall / subject behind something): 1) swing round the subject to the nearest clear angle (<= 60 deg),
    // 2) else slide the camera forward past the blocker and widen the lens, 3) else warn
    const tg = (hs.smp.head ? [hs.smp.head.eyes, hs.smp.head.cheekL, hs.smp.head.cheekR] : [hs.smp.anchor]);   // faces / the object's centre
    const fits = (X: State) => { const B = basis(X.az, X.el), P = posOf(X), t = Math.tan(X.fov * D2R / 2);
      return hs.smp.pts.every((q) => { const v = q.clone().sub(P), z = v.dot(B.fwd); if (z < 0.004) return false; return Math.abs(v.dot(B.right) / (z * t * ASPECT)) < 1.04 && Math.abs(v.dot(B.up) / (z * t)) < 1.04; }); };
    const tryAz = (az: number) => { const kk = {...k, s: {...k.s, az}, warn: [] as string[]}; const T1 = az === k.s.az ? S : solveRaw(kk, k.arr, hs.f0, posOf(S), prevP, hs.smp), T2 = avoidSolids(T1, kk, tg);
      return {T1, T2, moved: kk.warn.length > 0 || !fits(T1), bad: kk.warn.some((m) => /can't widen/.test(m)) || !fits(T2), msg: kk.warn[0]}; };
    const r0 = tryAz(k.s.az);
    if (r0.moved) {
      const az0 = k.s.az; let pick: ReturnType<typeof tryAz> | null = null, paz = az0;
      for (const off of [8, -8, 16, -16, 24, -24, 32, -32, 45, -45, 60, -60]) { const r = tryAz(az0 + off); if (!r.moved) { pick = r; paz = az0 + off; break; } }
      if (pick) { k.s = {...k.s, az: paz}; S = pick.T1; k.warn.push(`view blocked at az ${az0}: re-angled to az ${paz}`); }
      else if (!r0.bad) { S = r0.T2; k.warn.push(r0.msg); }
      else { let ok = false; for (const off of [10, -10, 20, -20, 30, -30, 45, -45, 60, -60, 75, -75, 90, -90]) { const r = tryAz(az0 + off); if (!r.bad) { k.s = {...k.s, az: az0 + off}; S = r.T2; k.warn.push(`view blocked at az ${az0}: re-angled to az ${az0 + off}; ${r.msg}`); ok = true; break; } }
        if (!ok) k.warn.push(`camera blocked by solids from every angle - change the key`); }
    }
  }
  k.dyn = k.shot === 'follow' || hs.moved > 0.25 || k.s.sub.some((x) => x.startsWith('prop:') && isMovingProp(x.slice(5)));
  k.st = S; keyCache.set(ck, S); return S;
}
/** per-frame state for moving subjects: subject smoothed over +-track frames; follow 'tilt' = camera stays at the arrival position */
const dynCache = new Map<string, State>();
function dynState(tk: TakeRT, j: number, rt: number): State {
  const k = tk.ks[j], ck = tk.name + '#' + j + '@' + rt.toFixed(4), c = dynCache.get(ck); if (c) return c;
  const S0 = staticState(tk, j), P0 = posOf(S0), h = k.s.track ?? (k.s.sub.some((x) => splitSub(x)[0] === 'prop') ? 4 : 15), sm: THREE.Vector3[] = []; let wsum = 0, acc = V(0, 0, 0), pts: THREE.Vector3[] | null = null, n0 = -1;
  const sh0 = shotAt(oldF(rt)).name;   // never average across a staging-beat change (people jump there)
  for (let q = -h; q <= h; q++) { const t = cl(rt + q / 30, tk.t0, tk.t1 - 1 / 30); if (shotAt(oldF(t)).name !== sh0) continue; const smp = sampleAt(k.s.sub, k.s.size, oldF(t), P0), wq = h + 1 - Math.abs(q); if (!smp.pts.length) continue;
    acc.addScaledVector(smp.anchor, wq); wsum += wq; sm.push(smp.anchor);
    if (!pts) { pts = smp.pts.map((p) => p.clone().multiplyScalar(wq)); n0 = smp.pts.length; } else if (smp.pts.length === n0) smp.pts.forEach((p, i) => pts![i].addScaledVector(p, wq)); }
  if (!wsum) return S0;
  const anc = acc.multiplyScalar(1 / wsum), vel = sm.length > 1 ? sm[sm.length - 1].clone().sub(sm[0]).multiplyScalar(30 / (sm.length - 1)) : V(0, 0, 0);
  let S: State;
  if ((k.s.follow ?? 'tilt') === 'tilt' || k.shot !== 'follow' && k.shot !== 'normal') {
    const lead = (k.s.lead2 ?? 0.25) * P0.distanceTo(anc) * Math.tan(S0.fov * D2R / 2), sp = vel.length();
    const L = anc.clone().add(S0.L.clone().sub(staticAnchor(tk, j))).addScaledVector(sp > 0.05 ? vel.clone().normalize() : V(0, 0, 0), lead * cl(sp / 1.5));
    S = stateFrom(P0, L, S0.fov, S0.roll, S0.az);
  } else {   // track: full re-solve on the smoothed subject
    const smp: Sample = {pts: pts!.map((p) => p.clone().multiplyScalar(1 / wsum)), anchor: anc, nChar: 0, nObj: 1};
    S = solveRaw(k, rt, oldF(rt), P0, null, smp);
  }
  dynCache.set(ck, S); return S;
}
const ancCache = new Map<string, THREE.Vector3>();
function staticAnchor(tk: TakeRT, j: number) { const ck = tk.name + '#' + j, c = ancCache.get(ck); if (c) return c; const k = tk.ks[j]; const a = holdSample(k, posOf(staticState(tk, j))).smp.anchor; ancCache.set(ck, a); return a; }

/** one key held: its framing + hold creep (push + lateral drift, ramped in so the camera never starts / stops dead) + legacy arc */
function heldAt(tk: TakeRT, j: number, rt: number): State {
  const k = tk.ks[j]; staticState(tk, j);
  const S0 = k.dyn ? dynState(tk, j, rt) : k.st!;
  const S: State = {...S0, L: S0.L.clone()};
  const tau = rt - k.arr + (j === 0 ? 0.6 : 0);   // key 0 enters already creeping (cameras move through edits)
  if (tau > 0 && k.creep !== 0) {
    const Tr = 0.35, G = 2.5, g0 = tau - Tr * (1 - Math.exp(-tau / Tr)), g = G * Math.tanh(g0 / G), c = k.creep;   // long holds: the creep slowly tapers (never drifts the subject out)
    const push = 0.55 * c / (0.5 * HW * 100), lat = 0.45 * Math.abs(c) / 100;
    S.d *= Math.exp(-push * g);
    const Bs = basis(S.az, S.el), vis = 2 * S.d * Math.tan(S.fov * D2R / 2) * ASPECT;
    S.L.addScaledVector(Bs.right, k.drift * lat * g * vis);
  }
  const hu = cl((rt - k.arr) / Math.max(0.3, k.hold1 - k.arr));
  if (k.s.arc || k.s.crane || k.s.fov1) { const e = STD.pos(hu); S.az += (k.s.arc ?? 0) * e; S.el += (k.s.crane ?? 0) * e; if (k.s.fov1) S.fov += (k.s.fov1 - k.s.fov) * e; }
  if (k.s.roll1 !== undefined) S.roll = (k.s.roll ?? 0) + (k.s.roll1 - (k.s.roll ?? 0)) * STD.pos(hu);
  return S;
}
const catmull = (P: THREE.Vector3[], u: number) => {
  const n = P.length - 1, x = cl(u) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)];
  const t2 = t * t, t3 = t2 * t;
  return V(0, 0, 0).addScaledVector(p0, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(p2, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(p3, 0.5 * t3 - 0.5 * t2);
};
/** blend from state A (wherever the camera is) toward key state B with progress e, along the key's move path */
function mix(A: State, B: State, e: number, k: KeyRT): State {
  const m = k.s.tripod || (k.shot === 'pov' && k.i > 0) ? 'pan' : k.mode;   // pov keys turn the head, they never move the eye
  if (GLIDES.includes(m)) {
    // pan + zoom along the van Wijk-Nuij optimal path: image motion stays perceptually even (a push that re-aims onto a small
    // object does not whip across it at the end), and the eased parameter = the share of the visible travel -> exact arrivals
    const fov = A.fov + (B.fov - A.fov) * e, tw = (f: number) => 2 * Math.tan(f * D2R / 2) * ASPECT;
    const w0 = A.d * tw(A.fov), w1 = B.d * tw(B.fov), D = B.L.clone().sub(A.L), u1 = D.length(), rho = 1.1;
    let u = 0, wv: number;
    if (u1 < 1e-4 * Math.max(w0, w1)) wv = w0 * Math.pow(w1 / w0, e);
    else {
      const b0 = (w1 * w1 - w0 * w0 + rho ** 4 * u1 * u1) / (2 * w0 * rho * rho * u1), b1 = (w1 * w1 - w0 * w0 - rho ** 4 * u1 * u1) / (2 * w1 * rho * rho * u1);
      const r0 = Math.log(-b0 + Math.sqrt(b0 * b0 + 1)), r1 = Math.log(-b1 + Math.sqrt(b1 * b1 + 1)), S = (r1 - r0) / rho, sv = e * S;
      u = w0 / (rho * rho) * (Math.cosh(r0) * Math.tanh(rho * sv + r0) - Math.sinh(r0)); wv = w0 * Math.cosh(r0) / Math.cosh(rho * sv + r0);
      if (e >= 1) { u = u1; wv = w1; }
    }
    let d = wv / tw(fov);
    if (m === 'pullpush') d *= 1 + (k.s.bump ?? 0.5) * Math.sin(Math.PI * e);
    return {L: u1 > 0 ? A.L.clone().addScaledVector(D, u / u1) : A.L.clone(), az: angLerp(A.az, B.az, e), el: A.el + (B.el - A.el) * e, d, fov, roll: A.roll + (B.roll - A.roll) * e, yawUp: angLerp(A.yawUp ?? A.az, B.yawUp ?? B.az, e)};
  }
  const PA = posOf(A), PB = posOf(B);
  if (m === 'fly') {
    // re-parameterised so equal steps of e = equal steps of IMAGE travel (path length relative to the distance to the subject)
    const pts = [PA, ...(k.s.via ?? []).map((v) => V(...v)), PB], N = 48, cum = [0]; let prev = catmull(pts, 0);
    for (let i = 1; i <= N; i++) { const u = i / N, P = catmull(pts, u), Lq = A.L.clone().lerp(B.L, u), dd = Math.max(0.05, P.distanceTo(Lq), 0.5 * (A.d + (B.d - A.d) * u));
      cum.push(cum[i - 1] + P.distanceTo(prev) / dd + 0.02); prev = P; }
    const tgt = e * cum[N]; let i = 1; while (i < N && cum[i] < tgt) i++; const ue = (i - 1 + (tgt - cum[i - 1]) / Math.max(1e-9, cum[i] - cum[i - 1])) / N;
    const P = catmull(pts, ue), L = A.L.clone().lerp(B.L, ue);
    return stateFrom(P, L, A.fov + (B.fov - A.fov) * e, A.roll + (B.roll - A.roll) * e, angLerp(A.yawUp ?? A.az, B.yawUp ?? B.az, e));
  }
  if (m === 'dolly') return stateFrom(PA.lerp(PB, e), A.L.clone().lerp(B.L, e), A.fov + (B.fov - A.fov) * e, A.roll + (B.roll - A.roll) * e, angLerp(A.yawUp ?? A.az, B.yawUp ?? B.az, e));
  // pan / whip: rotate about the camera (tripod), the body drifts to the new position along the way
  const fA = basis(A.az, A.el).fwd, fB = basis(B.az, B.el).fwd, q = new THREE.Quaternion().setFromUnitVectors(fA, fB), qi = new THREE.Quaternion().slerp(q, e);
  const fwd = fA.clone().applyQuaternion(qi), P = PA.lerp(PB, e), d = A.d + (B.d - A.d) * e;
  return stateFrom(P, P.clone().addScaledVector(fwd, d), A.fov + (B.fov - A.fov) * e, A.roll + (B.roll - A.roll) * e, angLerp(A.yawUp ?? A.az, B.yawUp ?? B.az, e));
}
const progress = (k: KeyRT, rt: number) => (rt <= k.ts ? 0 : rt >= k.te ? 1 : k.prof.pos((rt - k.ts) / (k.te - k.ts)));
/** the camera state of a take at real time rt: moves layered in start order */
function stateAt(tk: TakeRT, rt: number): State {
  let j0 = 0; for (let j = 1; j < tk.ks.length; j++) if (tk.ks[j].te <= rt) j0 = j;
  let S = heldAt(tk, j0, rt);
  for (let j = j0 + 1; j < tk.ks.length; j++) { const k = tk.ks[j]; if (rt <= k.ts) break; S = mix(S, heldAt(tk, j, rt), progress(k, rt), k); }
  return S;
}
/** where the camera is inside its take: last key started (j), moving = travelling into it (before 97 % of the travel) */
export function takeState(rt: number) {
  const tk = takeAt(rt); let j = 0; while (j + 1 < tk.ks.length && tk.ks[j + 1].ts <= rt + 1e-6) j++;
  const k = tk.ks[j], moving = j > 0 && rt < k.t97, u = moving ? (rt - k.ts) / Math.max(1e-3, k.te - k.ts) : 1;
  return {tk, j, moving, u};
}
/** current setup (checker / tools) */
export function setupAt(rt: number) {
  const {tk, j, moving} = takeState(rt), k = tk.ks[j];
  return {shot: tk.name, k: j, s: k.s, t0: k.ts, t1: j + 1 < tk.ks.length ? tk.ks[j + 1].ts : tk.t1, moving, shotType: k.shot};
}
/** hard cuts (take starts) and hidden edits, real seconds */
export const CUTS = TK.slice(1).map((t) => t.t0);
export const WHIP_EDITS = [...TK.flatMap((t) => t.ks.filter((k) => k.mode === 'whip').map((k) => (k.ts + k.te) / 2)), ...TK.filter((t) => t.enter && t.enter.kind !== 'cut').map((t) => t.t0)];

// ---- hidden-cut entries (whip / through) and legacy whips ----
const enterOf = (rt: number): {yaw: number; pitch: number; dz: number; blur: number} => {
  const o = {yaw: 0, pitch: 0, dz: 0, blur: 0}, i = takeIdx(rt);
  for (const n of [i, i + 1]) { const tk = TK[n]; if (!tk || !tk.enter || tk.enter.kind === 'cut' || n === 0) continue;
    const h = (tk.enter.dur ?? (tk.enter.kind === 'whip' ? 0.27 : 0.36)) / 2, d = rt - tk.t0; if (d < -h - 1e-6 || d >= h) continue;
    const u = d < 0 ? (d + h) / h : 1 - d / h, sg = d < 0 ? 1 : -1, x = u * u;   // accelerate into the cut, decelerate out of it (C1 at the ends)
    if (tk.enter.kind === 'whip') { const A = 24 * D2R, dir = tk.enter.dir ?? 'R';
      if (dir === 'L' || dir === 'R') o.yaw += (dir === 'R' ? -1 : 1) * sg * A * x; else o.pitch += (dir === 'U' ? 1 : -1) * sg * A * x;
      o.blur = Math.max(o.blur, 14 * x); }
    else o.dz += d < 0 ? Math.log(3.5) * x : -Math.log(1.8) * x;   // zoom-through (lens, not body: never drives into geometry): outgoing x3.5 into its subject, incoming ends a push
  }
  return o;
};
const WH = 3 / 30;
const whipAmt = (rt: number) => { for (const w of WHIPS) { const d = rt - w.t;
  if (d >= -WH && d < 0) { const u = (d + WH + 1 / 30) / WH; return {ang: w.s * 0.6 * u * u, blur: 10 * u * u}; }
  if (d >= 0 && d < WH) { const u = 1 - (d + 1 / 30) / WH; return {ang: -w.s * 0.6 * u * u, blur: 10 * u * u}; } } return {ang: 0, blur: 0}; };
export const inWhip = (rt: number) => WHIPS.some((w) => rt >= w.t - WH - 1e-6 && rt < w.t + WH)
  || TK.some((t, n) => n > 0 && t.enter && t.enter.kind !== 'cut' && Math.abs(rt - t.t0) < (t.enter.dur ?? 0.3) / 2 + 1e-6);
export const flashAt = (rt: number) => { for (const x of FLASHES) { const d = Math.floor((rt - x.t) * 30 + 1e-6); if (d >= 0 && d < 4) return x.a * [1, 0.55, 0.25, 0.08][d]; } return 0; };

// ======================================================================================================================
// evaluation
// ======================================================================================================================
export type Cam = {p: THREE.Vector3; l: THREE.Vector3; up: THREE.Vector3; fov: number; roll: number; yaw: number; pitch: number; blur: number; key: string; focus: number; cInf: number;
  setup: Setup; shot: string; anchor: THREE.Vector3; near: number; far: number; shotType: Shot; vignette?: string; clip?: [V3, number]; take: number; j: number; moving: boolean};
const camCache = new Map<string, Cam>();
export const clearCamCache = () => { camCache.clear(); keyCache.clear(); dynCache.clear(); ancCache.clear(); };
/** the camera at real time rt. forceTake: evaluate take #i even outside its time range (dissolves: the outgoing camera keeps
 *  moving 0.3 s past the cut, the incoming one already moves 0.3 s before it - render both and cross-fade) */
export function camAt(rt: number, forceTake?: number): Cam {
  const ck = rt.toFixed(5) + (forceTake ?? ''), c0 = camCache.get(ck); if (c0) return c0;
  const ti = forceTake ?? takeIdx(rt), tk = TK[ti], ts0 = takeState(rt), same = ts0.tk === tk;
  let j = same ? ts0.j : 0; if (!same) while (j + 1 < tk.ks.length && tk.ks[j + 1].ts <= rt + 1e-6) j++;
  const moving = same ? ts0.moving : j > 0 && rt < tk.ks[j].t97, u = same ? ts0.u : 1, k = tk.ks[j], s = k.s;
  const S = stateAt(tk, rt), en = same ? enterOf(rt) : {yaw: 0, pitch: 0, dz: 0, blur: 0};
  if (en.dz) S.fov = 2 * Math.atan(Math.tan(S.fov * D2R / 2) * Math.exp(-en.dz)) / D2R;
  if (k.shot !== 'pov') { const P0 = posOf(S); if (P0.y < 0.02 || (SOLIDS as SBox[]).some((b) => inBox(P0, b, Math.min(0.06, 0.2 * S.d)) && !inBox(S.L, b, 0.05))) {
    // never inside a solid mid-move: slide forward along the view out of it and widen the lens (same framing, continuous)
    const fw = basis(S.az, S.el).fwd, sol = (SOLIDS as SBox[]).filter((b) => !inBox(S.L, b, 0.05)); let dd = S.d;
    for (let i = 1; i <= 80; i++) { const q = P0.clone().addScaledVector(fw, S.d * i / 80); if (q.y >= 0.02 && !sol.some((b) => inBox(q, b, 0.1))) { dd = S.d * (1 - i / 80); break; } }
    S.fov = Math.min(88, 2 * Math.atan(Math.tan(S.fov * D2R / 2) * S.d / Math.max(0.05, dd)) / D2R); S.d = Math.max(0.05, dd); } }
  const Bs = basis(S.az, S.el), p = S.L.clone().addScaledVector(Bs.fwd, -S.d);
  const roll = S.roll * D2R;
  let yaw = en.yaw, pitch = en.pitch, fz = 1;
  const Tt = Math.tan(S.fov * D2R / 2);
  for (const q of KICKS) { const d = (rt - q.t) * 30; if (d < 0 || d > 9) continue; const dec = Math.exp(-d / 2.6);
    pitch += Math.sin(d * 2.3) * q.a * (8 / 960) * Tt * dec; yaw += Math.sin(d * 1.9 + 1) * q.a * (4 / 960) * Tt * dec; fz *= 1 - q.z * dec; }
  const w = whipAmt(rt); yaw += w.ang;
  const prev = tk.ks[Math.max(0, j - 1)], dofOf = (q: KeyRT) => q.s.dof ?? DOF_SHOT[q.shot] ?? DOF[q.s.size];
  const cInf = moving ? dofOf(prev) + (dofOf(k) - dofOf(prev)) * progress(k, rt) : dofOf(k);
  const near = cl(S.d * 0.12, 0.004, 0.05);
  // screen-up: the true basis, blended near vertical (|el| > 70) to the yawUp azimuth so top-downs never spin
  const wUp = cl((Math.abs(S.el) - 70) / 18), up = wUp > 0 ? basis(angLerp(S.az, S.yawUp ?? S.az, wUp * wUp * (3 - 2 * wUp)), S.el).up : Bs.up;
  const cam: Cam = {p, l: S.L.clone(), up: up.clone(), fov: S.fov * fz, roll, yaw, pitch, blur: Math.max(w.blur, en.blur), key: tk.name + j + (moving ? '~' : ''), focus: S.d, cInf,
    setup: s, shot: tk.name, anchor: S.L.clone(), near, far: Math.min(450, near * 30000), shotType: k.shot, vignette: k.shot === 'pov' ? s.vignette : undefined,
    clip: k.shot === 'xray' ? s.clip : undefined, take: ti, j, moving};
  void u;
  if (camCache.size > 20000) camCache.clear();
  camCache.set(ck, cam); return cam;
}
/** index of the take on screen at rt (for camAt(rt, i) during a dissolve) */
export const takeIndexAt = takeIdx;
/** apply to a three camera (used by the Rig and by the checkers, so both see the same image) */
export function applyCam(camera: THREE.PerspectiveCamera, c: Cam) {
  camera.position.copy(c.p); camera.up.copy(c.up ?? UPW); camera.lookAt(c.l); camera.rotateZ(c.roll); camera.rotateY(c.yaw); camera.rotateX(c.pitch);
  camera.fov = c.fov; if (c.near) { camera.near = c.near; camera.far = c.far; } camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}

// ======================================================================================================================
// per-frame exports: speed (the reference's metric), motion blur, key-subject box, caption height
// ======================================================================================================================
const mkCam = (c: Cam) => { const m = new THREE.PerspectiveCamera(c.fov, ASPECT, 0.01, 1000); applyCam(m, c); return m; };
export type Motion = {speed: number; tx: number; ty: number; lz: number; cut: boolean; blur: boolean; dir: [number, number]};
/** image motion between two cameras, fitted like the reference study: translation (% width) + zoom (ln scale) of the plane at the
 *  focus distance; speed = (|tx| + |ty| + |ln s| x half-height) in % of frame width per frame */
export function imageMotion(a: Cam, b: Cam): Omit<Motion, 'cut' | 'blur'> {
  const ca = mkCam(a), cb = mkCam(b), fw = new THREE.Vector3(); ca.getWorldDirection(fw);
  const rt = new THREE.Vector3().setFromMatrixColumn(ca.matrixWorld, 0).normalize(), up = new THREE.Vector3().setFromMatrixColumn(ca.matrixWorld, 1).normalize();
  const C = a.p.clone().addScaledVector(fw, a.focus), hy = a.focus * Math.tan(a.fov * D2R / 2), hx = hy * ASPECT;
  const A: [number, number][] = [], Bq: [number, number][] = [];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const P = C.clone().addScaledVector(rt, i / 2.5 * hx).addScaledVector(up, j / 2.5 * hy);
    const na = P.clone().project(ca), nb = P.clone().project(cb); if (nb.z > 1 || nb.z < -1) continue; A.push([na.x, na.y * HW]); Bq.push([nb.x, nb.y * HW]); }   // y in width units
  if (A.length < 5) return {speed: 999, tx: 0, ty: 0, lz: 0, dir: [0, 0]};
  const ma = [0, 0], mb = [0, 0]; A.forEach((p, i) => { ma[0] += p[0]; ma[1] += p[1]; mb[0] += Bq[i][0]; mb[1] += Bq[i][1]; }); ma[0] /= A.length; ma[1] /= A.length; mb[0] /= A.length; mb[1] /= A.length;
  let num = 0, den = 0; A.forEach((p, i) => { const ax = p[0] - ma[0], ay = p[1] - ma[1]; num += ax * (Bq[i][0] - mb[0]) + ay * (Bq[i][1] - mb[1]); den += ax * ax + ay * ay; });
  const sc = num / Math.max(1e-9, den), lz = Math.log(Math.max(1e-6, sc));
  const tx = (mb[0] - ma[0] * sc) / 2 * 100, ty = (mb[1] - ma[1] * sc) / 2 * 100;   // % of frame width (translation at the image centre)
  return {speed: (Math.abs(tx) + Math.abs(ty) + Math.abs(lz) * HW / 2 * 100) * 30, tx, ty, lz, dir: [tx, ty]};
}
const motCache = new Map<number, Motion>();
/** camera image motion at frame fr (forward difference fr -> fr+1), % frame width / s. cut = an edit between the two frames */
export function motion(fr: number): Motion {
  const c = motCache.get(fr); if (c) return c;
  const a = camAt(fr / 30), b = camAt((fr + 1) / 30), cut = a.take !== b.take;
  const m = cut ? {speed: 0, tx: 0, ty: 0, lz: 0, dir: [0, 0] as [number, number]} : imageMotion(a, b);
  const o: Motion = {...m, cut, blur: !cut && m.speed > 300 || a.blur > 4};
  motCache.set(fr, o); return o;
}
/** camera speed in % of frame width per second at real time rt (the render layer turns motion blur on above 300) */
export const camSpeed = (rt: number) => motion(Math.round(rt * 30)).speed;
/** motion blur for the render layer: on above 300 %/s (reference: blur only on snaps / whips); amount = image travel per frame
 *  (fraction of frame width), dir = screen direction (x right, y up, normalised); shutter 0.5 = 180 deg */
export function motionBlur(rt: number) {
  const m = motion(Math.round(rt * 30)), on = m.blur, L = Math.hypot(m.dir[0], m.dir[1]) || 1;
  return {on, speed: m.speed, amount: on ? m.speed / 30 / 100 : 0, dir: [m.dir[0] / L, m.dir[1] / L] as [number, number], shutter: 0.5};
}

/** the KEY subject of the current key: s.key, else the first object subject, else the first face */
export function keySubject(s: Setup): string { if (s.key) return s.key; const o = s.sub.find((x) => !['char', 'arms', 'head', 'eye'].includes(splitSub(x)[0])); return o ?? s.sub[0]; }
export type Box2 = {x0: number; x1: number; y0: number; y1: number; vis: boolean; sub: string};
/** screen box (0..1, y down) of the key subject at real time rt - the look / caption layer dodges it */
export function keyBox(rt: number): Box2 {
  const c = camAt(rt), cm = mkCam(c), sub = keySubject(c.setup), f = oldF(rt), [k] = splitSub(sub);
  const big = (c.setup.size === 'FS' || c.setup.size === 'WS' || c.setup.size === 'EWS') && !c.setup.key && c.shotType !== 'xray' && c.shotType !== 'top';
  if (big) return {x0: 0, x1: 0, y0: 0, y1: 0, vis: false, sub};   // wide shots: the caption may sit over the scene
  let pts: THREE.Vector3[];
  if (k === 'char' || k === 'head' || k === 'arms') { const smp = sampleAt([sub.replace(/^(arms|head):/, 'head:')], 'CU', f, c.p); pts = smp.head ? [smp.head.top, smp.head.chin, smp.head.cheekL, smp.head.cheekR] : smp.pts; }
  else pts = sampleAt([sub], c.setup.size, f, c.p).pts;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
  for (const p of pts) { const q = p.clone().project(cm); if (q.z > 1) continue; n++; const sx = (q.x + 1) / 2, sy = (1 - q.y) / 2; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
  if (!n) return {x0: 0, x1: 0, y0: 0, y1: 0, vis: false, sub};
  return {x0, x1, y0, y1, vis: x1 > 0 && x0 < 1 && y1 > 0 && y0 < 1, sub};
}
/** caption centre heights tried in order (fraction of frame height from the top); the reference's band is 64-70 % */
export const CAPTION_Y = [0.70, 0.76, 0.82, 0.64, 0.30, 0.24];
export const CAPTION_HALF = 0.04;
/** caption centre (fraction of height from the top) that stays clear of the key subject for the whole interval [a, b] (real s).
 *  null = nowhere safe (the framing must change: gate CAPKEY). Call once per caption (its first word -> its last word + hold). */
export function captionY(a: number, b = a): number | null {
  // only frames where the camera holds on its key (mid-move the frame is in transit and the key is about to change)
  const boxes: Box2[] = []; for (let t = a; t <= b + 1e-6; t += 2 / 30) { if (camAt(t).moving) continue; const q = keyBox(t); if (q.vis) boxes.push(q); }
  for (const y of CAPTION_Y) { const y0 = y - CAPTION_HALF, y1 = y + CAPTION_HALF;
    if (boxes.every((q) => q.y1 + 0.01 < y0 || q.y0 - 0.01 > y1 || q.x1 < 0.12 || q.x0 > 0.88)) return y; }
  return null;
}

// ---- finalize: estimate each move's image travel; big fast moves get the operator's front-loaded snap ease (reference: moves
// peaking >= 200 %/s peak at ~0.28 and settle exponentially); flag zooms reference never does in one move ----
const SNAPV = (() => { const p = snapProf(0.22); let m = 0; for (let i = 0; i < 400; i++) m = Math.max(m, (p.pos((i + 1) / 400) - p.pos(i / 400)) * 400); return m; })();
export type Travel = {zoom: number; travel: number; peakEst: number};
export const TRAVEL = new Map<string, Travel>();
for (const tk of TK) for (let j = 1; j < tk.ks.length; j++) {
  const k = tk.ks[j], A = staticState(tk, j - 1), B = staticState(tk, j), wv = (S: State) => S.d * 2 * Math.tan(S.fov * D2R / 2) * ASPECT;
  const zr = wv(A) / wv(B), fa = basis(A.az, A.el).fwd, fb = basis(B.az, B.el).fwd, hf = 2 * Math.atan(Math.tan(A.fov * D2R / 2) * ASPECT) / D2R;
  const travel = Math.abs(Math.log(zr)) * HW / 2 * 100 + A.L.distanceTo(B.L) / ((wv(A) + wv(B)) / 2) * 100 + Math.acos(cl(fa.dot(fb), -1, 1)) / D2R / hf * 100 * 0.5;
  let peakEst = travel * (k.prof === STD ? 1.55 : SNAPV) / k.dur;
  if (GLIDES.includes(k.mode) && k.mode !== 'snap' && !k.s.tripod && k.s.move !== 'glide' && peakEst > 220 && k.s.peak === undefined) {
    const p = snapProf(0.22); k.prof = p; k.ts = k.arr - p.u90 * k.dur; k.te = k.ts + k.dur; k.t97 = k.ts + p.u97 * k.dur; peakEst = travel * SNAPV / k.dur;
    k.warn.push(`fast move (~${peakEst.toFixed(0)} %/s peak): front-loaded snap ease`);
  }
  if (k.mode !== 'fly' && k.shot !== 'follow' && (zr > 4.5 || zr < 1 / 4.5)) k.warn.push(`zoom x${(zr > 1 ? zr : 1 / zr).toFixed(1)} ${zr > 1 ? 'in' : 'out'} in one move (reference: push <= x3.5, pull >= x0.4) - cut / dissolve instead`);
  TRAVEL.set(tk.name + '#' + j, {zoom: zr, travel, peakEst});
}
for (const tk of TK) for (let j = 0; j < tk.ks.length; j++) tk.ks[j].hold1 = j + 1 < tk.ks.length ? Math.max(tk.ks[j].arr + 0.2, tk.ks[j + 1].ts) : tk.t1;

// ======================================================================================================================
// reports for the checkers
// ======================================================================================================================
export type MoveRec = {take: string; j: number; mode: Move; shot: Shot; ts: number; arr: number; te: number; word?: WordRef; warn: string[]};
export const MOVES: MoveRec[] = TK.flatMap((t) => t.ks.slice(1).map((k) => ({take: t.name, j: k.i, mode: k.mode, shot: k.shot, ts: k.ts, arr: k.arr, te: k.te, word: k.s.word, warn: k.warn})));
export const KEY_WARN = TK.flatMap((t) => t.ks.flatMap((k) => k.warn.map((m) => ({take: t.name, j: k.i, msg: m}))));
export {TOTAL, WORDS_REAL};
/** legacy view (tools): take name -> keys */
export const SETUPS: Record<string, Setup[]> = Object.fromEntries(TAKES.map((t) => [t.name, t.keys]));
export const CREEP = 3.5, ARC_DRIFT = 0;
void shotAt; void shotEndReal; void realOf; void T; void sceneTime; void timeScale;
