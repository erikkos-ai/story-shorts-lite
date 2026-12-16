// RENDER side: everything one rendered "side" of a frame needs (camera, mood, fx, DOF, motion blur, keys),
// plus the transition schedule. During a dissolve the frame is two sides (outgoing + incoming), both moving.
// The video's '@story/look' may export (all optional): MOODS, FX, TRANSITIONS, CAPTIONS, FOCUS, KEYS — see ../look/LOOK-API.md.
import * as THREE from 'three';
import * as LOOK from '@story/look';
import {SHOT_REAL, warp, cl} from '../core/clock';
import {camAt, applyCam, CUTS, TAKES, FLASHES, motionBlur, type Cam} from '../camera/camera';
import {stage as stageAt} from '../core/staging';
import {MOODS_LIB, lerpMood, fxAt, flash as mkFlash, type MoodKey, type MoodState, type SceneLights, type FxEvent, type FxState, type V3} from '../look/moods';

const L = LOOK as any;
export const ASPECT = 9 / 16;

// ---------------------------------------------------------------------------------------------
// names -> cut times
// ---------------------------------------------------------------------------------------------
const TAKE_T0: Record<string, number> = {};
TAKES.forEach((t, i) => { TAKE_T0[t.name] = i === 0 ? 0 : CUTS[i - 1]; });
/** a take / shot name or seconds -> real seconds; numbers within 0.15 s of a take cut snap to it */
export function timeOf(at: number | string): number {
  if (typeof at === 'string') { if (TAKE_T0[at] !== undefined) return TAKE_T0[at]; if (SHOT_REAL[at] !== undefined) return snap(SHOT_REAL[at]); throw new Error('look: unknown take/shot ' + at); }
  return at;
}
const snap = (t: number) => { let b = t, bd = 0.15; for (const c of CUTS) { const d = Math.abs(c - t); if (d < bd) { bd = d; b = c; } } return b; };

// ---------------------------------------------------------------------------------------------
// moods
// ---------------------------------------------------------------------------------------------
type RK = {t: number; st: MoodState; blend: number; scene: SceneLights};
const MK: RK[] = ((L.MOODS as MoodKey[] | undefined) ?? [{at: 0, mood: 'day'}]).map((k) => ({t: timeOf(k.at), st: {...MOODS_LIB[k.mood], ...(k.o ?? {})}, blend: k.blend ?? 0, scene: k.scene ?? {}}))
  .sort((a, b) => a.t - b.t);
export function moodAt(rt: number): {st: MoodState; scene: SceneLights} {
  let i = -1; for (let j = 0; j < MK.length; j++) if (MK[j].t <= rt + 1e-6) i = j;
  if (i < 0) return {st: MK[0].st, scene: MK[0].scene};
  const k = MK[i]; if (i === 0 || k.blend <= 0) return {st: k.st, scene: k.scene};
  const u = cl((rt - k.t) / k.blend); const e = u * u * (3 - 2 * u);
  return {st: lerpMood(MK[i - 1].st, k.st, e), scene: e < 0.5 && Object.keys(k.scene).length === 0 ? MK[i - 1].scene : k.scene};
}
/** night amount 0..1 for kits that dim daylight (grocery MOOD): from the active mood's sky darkness */
export const nightAt = (rt: number) => { const m = moodAt(rt).st, l = 0.2126 * m.skyTop[0] + 0.7152 * m.skyTop[1] + 0.0722 * m.skyTop[2]; return 1 - cl((l * m.skyMix + (1 - m.skyMix) * 0.3) / 0.3); };

// ---------------------------------------------------------------------------------------------
// fx (lightning flashes, explosions). Camera FLASHES from takes.ts become lightning strikes too.
// ---------------------------------------------------------------------------------------------
const FXL: FxEvent[] = [...((L.FX as FxEvent[] | undefined) ?? []), ...FLASHES.map((f) => mkFlash(f.t, f.a))];
export const fxNow = (rt: number): FxState => fxAt(FXL, rt);

// ---------------------------------------------------------------------------------------------
// transitions
// ---------------------------------------------------------------------------------------------
export type TransitionKind = 'dissolve' | 'dip' | 'wipe' | 'auto' | 'cut' | 'whip' | 'flash';
/** dissolve-family kinds render both sides: 'dissolve' cross-fade, 'dip' luminance dip through dark (no double exposure),
 *  'wipe' soft directional wipe (dir 1 = left->right, -1 = right->left, 2 = top->bottom, -2 = bottom->top),
 *  'auto' = dissolve unless both sides show big faces in the same screen area, then wipe. A plain 'dissolve' gets the same
 *  ghost guard (-> wipe) unless `guard: false`. */
export type Transition = {at: number | string; kind: TransitionKind; frames?: number; dir?: 1 | -1 | 2 | -2; ang?: number; guard?: boolean};
export type TR = {tc: number; kind: TransitionKind; n: number; dir: 1 | -1 | 2 | -2; ang: number; guard: boolean; style?: 'dissolve' | 'dip' | 'wipe'};
export const twoSided = (k: TransitionKind) => k === 'dissolve' || k === 'dip' || k === 'wipe' || k === 'auto';
export const TRS: TR[] = ((L.TRANSITIONS as Transition[] | undefined) ?? CUTS.map((c) => ({at: c, kind: 'auto' as const})))
  .map((x) => { const tc = timeOf(x.at), s = snap(tc); return {tc: s, kind: x.kind, n: x.frames ?? (twoSided(x.kind) ? 6 : x.kind === 'whip' ? 4 : 5), dir: x.dir ?? 1, ang: x.ang ?? 0.5, guard: x.guard ?? true}; })
  .sort((a, b) => a.tc - b.tc);

/** which transition (if any) touches time rt, and where in it we are (k = frame offset from the cut frame) */
export function trAt(rt: number) {
  for (const t of TRS) {
    const cutF = Math.ceil(t.tc * 30 - 1e-6), fr = Math.round(rt * 30), k = fr - cutF;
    if (twoSided(t.kind) && k >= -t.n / 2 && k < t.n / 2) return {t, k, alpha: (k + t.n / 2 + 0.5) / t.n};
    if (t.kind === 'whip' && k >= -t.n && k < t.n) return {t, k, alpha: k < 0 ? 0 : 1};
    if (t.kind === 'flash' && k >= -2 && k < 5) return {t, k, alpha: k < 0 ? 0 : 1};
  }
  return null;
}
const FLASH_CUT = [0.35, 0.8, 1, 0.7, 0.4, 0.18, 0.06];
export const flashCutOverlay = (k: number) => FLASH_CUT[k + 2] ?? 0;

// ---------------------------------------------------------------------------------------------
// camera per side: outgoing side keeps moving past the cut, incoming starts moving before it (velocity extrapolation)
// ---------------------------------------------------------------------------------------------
export type SideKey = 'A' | 'B' | null;
const ext = (c1: Cam, c0: Cam, k: number): Cam => ({...c1, p: c1.p.clone().add(c1.p.clone().sub(c0.p).multiplyScalar(k)), l: c1.l.clone().add(c1.l.clone().sub(c0.l).multiplyScalar(k)),
  fov: c1.fov + (c1.fov - c0.fov) * k, anchor: c1.anchor.clone().add(c1.anchor.clone().sub(c0.anchor).multiplyScalar(k))});
export function camSide(t: number, side: SideKey, tc: number): Cam {
  if (side === 'A' && t > tc - 1 / 30 + 1e-6) { const c1 = camAt(tc - 1 / 30), c0 = camAt(tc - 2 / 30); return ext(c1, c0, (t - (tc - 1 / 30)) * 30); }
  if (side === 'B' && t < tc - 1e-6) { const c0 = camAt(tc), c1 = camAt(tc + 1 / 30); return ext(c0, c1, (tc - t) * 30); }
  return camAt(t);
}
/** extra yaw (rad) of a whip transition at time t for that side */
function whipYaw(tr: TR | null, side: SideKey, t: number) {
  if (!tr || tr.kind !== 'whip') return 0;
  const k = t * 30 - Math.ceil(tr.tc * 30 - 1e-6), n = tr.n;
  if (side === 'A' && k < 0 && k >= -n - 1) { const u = cl((k + n + 1) / n); return tr.dir * tr.ang * u * u; }
  // B: u runs past 1 for the half-frame back-sample at k = 0, so the incoming first frame carries the whip's motion blur (was sharp)
  if (side === 'B' && k >= -1 && k < n) { const u = Math.max(0, (n - k) / n); return -tr.dir * tr.ang * u * u; }
  return 0;
}

// ---------------------------------------------------------------------------------------------
// focus (DOF) + key objects
// ---------------------------------------------------------------------------------------------
export type FocusRule = {from: number | string; to: number | string; focus?: number | V3 | ((rt: number) => number); px?: number};
export type KeyRule = {from: number | string; to: number | string; at: V3; r: number};
const FOC: FocusRule[] = L.FOCUS ?? [], KEYS: KeyRule[] = L.KEYS ?? [];
const inR = (rt: number, r: {from: number | string; to: number | string}) => rt >= timeOf(r.from) - 1e-6 && rt < timeOf(r.to);
export const keysAt = (rt: number) => KEYS.filter((k) => inR(rt, k)).slice(0, 4);

// ---------------------------------------------------------------------------------------------
// the side state
// ---------------------------------------------------------------------------------------------
export type SideState = {
  rt: number; tStage: number; stageF: number; cam: Cam; yaw: number; mood: MoodState; scene: SceneLights; fx: FxState;
  sunDir: THREE.Vector3; camAz: number; dof: {px: number; focus: number}; blur: number; speed: number; prevViewProj: THREE.Matrix4; keys: KeyRule[];
};
const tmpCam = new THREE.PerspectiveCamera(40, ASPECT, 0.05, 450);
export const applySide = (camera: THREE.PerspectiveCamera, c: Cam, yaw: number) => { applyCam(camera, c); if (yaw) { camera.rotateY(yaw); camera.updateMatrixWorld(true); } };
const sstep = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const D2R = Math.PI / 180;

export function sideState(rt: number, side: SideKey, tr: TR | null): SideState {
  const tc = tr?.tc ?? 0;
  const tStage = side === 'A' ? Math.min(rt, tc - 1 / 30) : side === 'B' ? Math.max(rt, tc) : rt;
  const cam = camSide(rt, side, tc), yaw = whipYaw(tr, side, rt);
  const {st, scene} = moodAt(tStage), fx = fxNow(rt);
  // sun: camera-relative (3/4 behind the subject by default), fixed per take from its first key
  const take = TAKES.find((t) => t.name === cam.shot) ?? TAKES[0], az0 = take.keys[0].az;
  const azW = (scene.sunAzWorld ?? az0 + 180 + st.sunAz) * D2R, el = st.sunEl * D2R;
  const sunDir = new THREE.Vector3(Math.sin(azW) * Math.cos(el), Math.sin(el), Math.cos(azW) * Math.cos(el)).normalize();
  // DOF: close-ups only (blur at infinity from the take, px @1080), focus = take focus distance; FOCUS rules override
  let px = sstep(17, 24, cam.cInf) * Math.min(cam.cInf, 22), focus = cam.focus;
  const fr = FOC.find((r) => inR(rt, r));
  if (fr) { if (fr.px !== undefined) px = fr.px; const f = fr.focus;
    if (typeof f === 'number') focus = f; else if (typeof f === 'function') focus = f(rt);
    else if (Array.isArray(f)) { const d = new THREE.Vector3(...f).sub(cam.p); const fwd = cam.l.clone().sub(cam.p).normalize(); focus = Math.max(0.3, d.dot(fwd)); } }
  // motion blur: image speed of points at the focus depth between now and half a frame earlier (180° shutter)
  // shutter sample half a frame back -- but never across a take cut: on a take's first frame(s) (or any frame whose
  // back-sample would land in the previous take) sample half a frame FORWARD instead (blur kernel is symmetric)
  let ts = rt - 0.5 / 30, pc = camSide(ts, side, tc);
  if ((pc as any).take !== undefined && (pc as any).take !== (cam as any).take) { ts = rt + 0.5 / 30; pc = camSide(ts, side, tc); }
  if ((pc as any).take !== undefined && (pc as any).take !== (cam as any).take) pc = cam;   // 1-frame take: no motion sample
  const pyaw = whipYaw(tr, side, ts);
  tmpCam.aspect = ASPECT; applySide(tmpCam, pc, pyaw);
  const prevViewProj = new THREE.Matrix4().multiplyMatrices(tmpCam.projectionMatrix, tmpCam.matrixWorldInverse);
  tmpCam.aspect = ASPECT; applySide(tmpCam, cam, yaw);
  let maxd = 0; const q = new THREE.Vector3();
  for (const [x, y] of [[0, 0], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
    q.set(x, y, 0.5).unproject(tmpCam).sub(tmpCam.position).normalize();
    const fwd = new THREE.Vector3(); tmpCam.getWorldDirection(fwd);
    const wp = tmpCam.position.clone().addScaledVector(q, focus / Math.max(0.2, q.dot(fwd)));
    const b = wp.clone().project(tmpCam);
    const pa = new THREE.Vector4(wp.x, wp.y, wp.z, 1).applyMatrix4(prevViewProj); const ax = pa.x / pa.w, ay = pa.y / pa.w;
    maxd = Math.max(maxd, Math.hypot((b.x - ax) / 2, (b.y - ay) / 2 * (1 / ASPECT)));
  }
  const speed = maxd * 100 / (0.5 / 30);   // % of frame width per second
  let blur = sstep(250, 350, speed); if (cam.blur > 3) blur = Math.max(blur, 1);
  // plain frames (no transition side): the camera's own per-take motion gate decides (never across a cut)
  if (side === null && !yaw) { const mb = motionBlur(rt); if (!mb.on) blur = 0; }
  // first frame(s) of a hard / flash cut: never blur (only a whip transition's own yaw may blur there)
  if (side === null && !yaw && CUTS.some((c) => rt >= c - 1e-6 && rt < c + 1.5 / 30)) blur = 0;
  if (tr && !twoSided(tr.kind) && tr.kind !== 'whip' && Math.abs(rt - tr.tc) < 1.5 / 30) blur = 0;
  // whip: the two frames either side of the swap are always fully blurred (no sharp frame of either framing mid-whip)
  if (tr && tr.kind === 'whip' && Math.abs(rt * 30 - Math.ceil(tr.tc * 30 - 1e-6)) <= 1.01) blur = 1;
  return {rt, tStage, stageF: warp(tStage) * 30, cam, yaw, mood: st, scene, fx, sunDir, camAz: az0, dof: {px, focus}, blur, speed, prevViewProj, keys: keysAt(tStage)};
}

// ---------------------------------------------------------------------------------------------
// ghost guard: do both sides show a big face in the same screen area at the cut? -> resolve the dissolve style
// ---------------------------------------------------------------------------------------------
const ghostCam = new THREE.PerspectiveCamera(40, ASPECT, 0.05, 450);
function facesAt(st: SideState) {
  applySide(ghostCam, st.cam, st.yaw);
  return stageAt(st.stageF).people.filter((q) => !q.bg).map((q) => {
    const h = new THREE.Vector3(q.p[0], q.p[1] + (q.sit ? 1.0 : 1.42), q.p[2]), d = h.distanceTo(ghostCam.position), s = h.clone().project(ghostCam);
    return {x: s.x / 2 * ASPECT, y: s.y / 2, r: 0.28 / (d * Math.tan(ghostCam.fov * Math.PI / 360)) / 2, ok: s.z < 1 && Math.abs(s.x) < 1.2 && Math.abs(s.y) < 1.2};
  }).filter((f) => f.ok);
}
/** true when the outgoing and incoming frames both hold a face >= 6 % of frame height whose boxes overlap */
export function ghosting(t: TR) {
  const A = facesAt(sideState(t.tc - 1 / 30, 'A', t)), B = facesAt(sideState(t.tc, 'B', t));
  return A.some((a) => a.r > 0.03 && B.some((b) => b.r > 0.03 && Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * 1.1));
}
export function styleOf(t: TR): 'dissolve' | 'dip' | 'wipe' {
  if (t.style) return t.style;
  t.style = t.kind === 'dip' ? 'dip' : t.kind === 'wipe' ? 'wipe' : (t.kind === 'auto' || t.guard) && ghosting(t) ? 'wipe' : 'dissolve';
  return t.style;
}
