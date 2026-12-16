// Cut-out character RIG + frame-driven animation library (deterministic: everything is a pure function of the frame).
// Hierarchy:  root(yaw to camera, flip, squash) > roll(rz, thrown flat) > hips(ground-solved) > legs(thigh>shin>foot)
//                                               > torso(lean/tilt) > body, arms(upper>fore>hand>prop), neck>head>face/hat/fx
// Limbs use an ink layer + fill layer per segment (all inks below all fills) so joints read as one continuous stroke.
//
// acting model: held poses, no idle sway (tiny breath only); every move = anticipation 4-7 f,
// 1-frame snap with overshoot, 2-3 f hold, 4-6 f settle. Mouths are driven by the voice (`say`), expressions switch behind a
// 2-frame blink (`faces`), stressed words get an accent pop (`accents`, auto from `say`), listeners get micro-reactions (`beats`),
// emotion layers (flood, steam, tears, blush, pale, soot ...) come from the expression or `fx`.
import React from 'react';
import * as THREE from 'three';
import {CART_K, SK, LOOKS, FACE, Who, View, Expr, HandK, EXPR, PartTex, InkFill, limbTex, handTex, footTex, bodyTex, headTex, hatTex, eyesTex, browsTex, mouthTex, accTex,
  basketTex, xrayLimb, xrayHand, xrayBodyTex, xrayHeadTex, sweatTex, puffTex, tearTex, streamTex, tickTex, veinTex, blushTex, propTex, PROP_UPRIGHT, type PropK, type EyeK, type Skin, type ExprFx, type HatKind, pinchTip, handR} from './charparts';
import {lipAt, autoAccents, type Say, type Word3, type Vis} from './lipsync';
export {sayRange, quotes, wordsTL, lipTrack, autoAccents} from './lipsync';
export type {Say, Word3} from './lipsync';

type V3 = [number, number, number];
export type ActName = 'idle' | 'walk' | 'talk' | 'push' | 'point' | 'cross' | 'flex' | 'shrug' | 'slump' | 'bounce' | 'cheer' | 'tired' | 'tiredWalk'
  | 'wink' | 'lookSide' | 'think' | 'present' | 'proud' | 'eureka' | 'pull' | 'wave'
  // ---- acting ----
  | 'armsUp' | 'fistShake' | 'hips' | 'recoil' | 'cower' | 'shield' | 'lookUpBig' | 'laugh' | 'kneeSlap' | 'bellyLaugh' | 'wheeze' | 'pointLaugh' | 'facepalm' | 'jawDrop'
  | 'flat' | 'crouch' | 'holdOut' | 'hammer' | 'aim' | 'snatch' | 'yell' | 'nod' | 'headShake' | 'scratch' | 'ringRope' | 'march' | 'clap' | 'carryKeg' | 'gripRope'
  | 'tremble' | 'lookUp' | 'bow' | 'pointUp' | 'handOut' | 'chinUp' | 'holdUp' | 'reach' | 'kneel' | 'kneelHammer' | 'spread' | 'holdCross' | 'raiseCross' | 'earsClamp' | 'tumble' | 'drawPlan' | 'getUp' | 'cheek' | 'reachOut' | 'getUp2';
/** listener micro-reactions (absolute frame, kind) */
export type Beat = 'wince' | 'blink' | 'lean' | 'nod' | 'gasp' | 'pop' | 'flinch' | 'shake' | 'squint' | 'ticks';
/** explicit emotion layers (absolute frames). Expressions already carry their own (fury -> flood+steam, cryLaugh -> tears ...). */
export type Fx = {
  flood?: string; floodAt?: number; dark?: number;   // flood colour (#7a4fc4 purple, #d4403a red), start frame (rises over 8 f), extra darkening 0..1
  steam?: boolean | number;                          // true = 4 f after the flood is full, number = start frame
  tears?: 'cry' | 'laugh'; blush?: number; sweat?: number; pale?: boolean; green?: boolean;
  xray?: boolean; soot?: boolean; smoke?: boolean; spikes?: boolean; vein?: boolean; shake?: number; ticks?: number[]; laughMouth?: boolean; tickPop?: boolean;
};
export type PersonP = {
  who: Who; p: V3; act?: ActName; expr?: Expr;
  from?: {act: ActName; expr?: Expr}; k?: number;     // previous action (k: legacy cross-fade weight; acting now uses the anticipation/snap curve on lf)
  lf?: number;                                         // frames since `act` started (pop-in gestures)
  talk?: boolean; view?: View | 'auto'; dir?: 1 | -1; look?: number; turn?: number; pace?: number; seed?: number;
  basket?: boolean; sweat?: boolean; pointUp?: boolean;
  /** seated on a chair (front: thighs foreshortened; side: thighs forward), hip at ~0.5 m */
  sit?: boolean;
  /** lying face-up on the floor (0..1 blend): the cut-out tips back about its feet so a high / top-down camera sees the whole front (spread-eagle) */
  lie?: number;
  /** play right-arm gestures on the near (left) arm */
  swapArms?: boolean;
  /** background extra (culled far from camera) / sitting inside a car (checker: exempt from person-car overlap) */
  bg?: boolean; inCar?: boolean;
  /** cart held with both hands: world cart centre p, yaw ry (handle at local x=-0.3), scale sc, id = index in carts[], k = grip weight 0..1 */
  hold?: {p: V3; ry: number; sc?: number; id?: number; k?: number};
  /** FACES: gaze target - a world point (scene partner's position / prop) or 'cam' (addressing the viewer). Drives pupils, a 3/4 face
   *  turn (features slide 10-20 % HW toward it) and a head roll. Explicit `look` / `turn` still win. */
  gaze?: V3 | 'cam';
  /** opt-in: ease the gaze from `gazeFrom` to `gaze` (gazeK 0 = gazeFrom, 1 = gaze) so a head turn takes several frames, not one */
  gazeFrom?: V3 | 'cam'; gazeK?: number;
  /** opt-in (twobombs v14): draw the arms as thick shirt sleeves (true = the look's main colour) */
  sleeve?: string | boolean;
  // ---------------- ----------------
  /** LIP-SYNC: the words this character is speaking, [word, startSec, endSec] on the f/30 clock (or {words, yell, gain}) */
  say?: Say | Word3[];
  /** stressed-word frames (absolute, = word start); the accent pop peaks 4 f before. Auto-derived from `say` unless autoAccent:false */
  accents?: number[]; autoAccent?: boolean;
  /** expression track [absFrame, expr]: each switch hides behind a blink (half 1 f, closed 2 f, half 1 f; face swaps on the closed frame) */
  faces?: [number, Expr][];
  /** set by seq(): previous expression + frames since the switch (blink-masked like `faces`) */
  fromExpr?: Expr; ef?: number;
  fx?: Fx; beats?: [number, Beat][];
  /** prop in the hand (drop, hammer, pistol, rod, glass, bucket); propHand default 'R'; visible from/until absolute frames */
  prop?: PropK; propHand?: 'L' | 'R'; propFrom?: number; propUntil?: number;
  /** laugh variety 0 head-back, 1 wheeze (bent, points), 2 belly, 3 knee-slap; default from seed */
  laughStyle?: 0 | 1 | 2 | 3;
  /** opt-in: enter every new (non-SELF) act with a plain ease over this many frames instead of the snap profile (continuous takes) */
  softFrom?: number;
  /** opt-in: getUp2 length in frames (with a held knee beat + small head shake) */
  getUpLen?: number;
  /** natural blinks: 'rare' (default, one every 4-6 s on long holds), 'none', or explicit absolute frames */
  blinks?: 'rare' | 'none' | number[];
  /** held head roll (rad) for this pose; default = per-character attitude */
  tilt?: number;
  /** hat override: put a hat on / take it off ('none'); plume colour or false = plume shot off (cavalier/furhat/turban) */
  hat?: HatKind | 'none'; plume?: string | false;
  /** reach / snatch target (world point): the right hand extends to it (clamped to arm length); 'reach' stays out, 'snatch' pulls back */
  reach?: V3;
  /** leather glove colour on both hands (e.g. rupert '#1e1a20'): bigger hand + flared gauntlet cuff + shine */
  glove?: string;
};
/** pick the action for a local frame from a list of [startFrame, act, expr]; the switch uses anticipation/snap (acts) and a blink (expr) */
export function seq(lf: number, list: [number, ActName, Expr?][], fade = 6): Pick<PersonP, 'act' | 'expr' | 'from' | 'k' | 'lf' | 'fromExpr' | 'ef'> {
  let i = 0; while (i + 1 < list.length && list[i + 1][0] <= lf) i++;
  const [a, act, expr0] = list[i], prev = i > 0 ? list[i - 1] : null;
  // expression: carried forward from the last explicit one; the switch time = start of the entry where it last changed
  const ex: (Expr | undefined)[] = []; list.forEach((q, j) => ex.push(q[2] ?? (j ? ex[j - 1] : undefined)));
  const expr = ex[i]; let fromExpr: Expr | undefined, ef = 999;
  for (let j = i; j > 0; j--) if (ex[j] !== ex[j - 1] && ex[j - 1] !== undefined) { fromExpr = ex[j - 1]; ef = lf - list[j][0]; break; }
  return {act, expr, lf: lf - a, from: prev ? {act: prev[1], expr: prev[2]} : undefined, k: prev ? cl((lf - a) / fade) : 1, fromExpr, ef};
}
/** expression track helper for shot-local frames: faces([[0,'calm'],[40,'smug']], shotStartFrame) -> absolute track */
export const facesAt = (list: [number, Expr][], at = 0): [number, Expr][] => list.map(([f, e]) => [f + at, e]);

// ---------- math ----------
const TAU = Math.PI * 2;
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (t: number) => { t = cl(t); return t * t * (3 - 2 * t); };
const backOut = (t: number) => { t = cl(t); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const pos = (x: number) => Math.max(0, x);
/** ACTING curve for entering a held pose at local frame lf: anticipation (A f, pulls 12 % the other way), 1-frame snap to 112 %,
 *  hold 2 f, settle over 5 f to 100 %. Values outside 0..1 are intended (lerp overshoots). */
export function snapK(lf: number, A = 5): number {
  if (lf < 0) return 0;
  if (lf < A) return -0.12 * sm(lf / A);
  const d = lf - A;
  if (d < 1) return 1.12;
  if (d < 3) return 1.08;
  return 1 + 0.08 * (1 - sm((d - 3) / 5));
}
/** accent envelope around a peak frame: dip (anticipation) 6 f, snap 1 f, hold 2 f, settle 5 f. Range -0.35..1.15 */
function accEnv(d: number): number {
  if (d < -6 || d > 9) return 0;
  if (d < 0) return -0.35 * sm((d + 6) / 5);
  if (d < 1) return 1.15;
  if (d < 3) return 1.0;
  return 1 - sm((d - 3) / 6);
}
/** 2-bone IK in the limb's "+x side" frame. Returns [upper rotation, elbow rotation]; bend +1 = elbow on the CCW side */
function ik(tx: number, ty: number, sx: number, sy: number, L1: number, L2: number, bend: 1 | -1): [number, number] {
  const dx = tx - sx, dy = ty - sy, d = cl(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
  const base = Math.atan2(dx, -dy);
  const A = Math.acos(cl((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const B = Math.acos(cl((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
  return [base + bend * A, -bend * (Math.PI - B)];
}

// ---------- pose ----------
type Arm = [number, number, number];          // shoulder, elbow, wrist. front/back: + = outward/upward (mirrored per side); side: + = forward
type Leg = [number, number, number, number];  // hip, knee, ankle, lift (front-view foreshortening 0..1)
export type Pose = {
  x: number; y: number; sq: number; lean: number; tilt: number; tsy: number; sh: number;
  hd: number; hy: number; turn: number; look: number; lookY: number; brow: number; hat: number;
  aL: Arm; aR: Arm; lL: Leg; lR: Leg; stL: number; stR: number; hL: HandK; hR: HandK;
  expr: Expr; vis: Vis; blink: boolean; sweat: number; swing: number;
  //
  rz: number; ox: number; oy: number; hsq: number; hatX: number; hatR: number; jit: number; lo: number;   // lo = laugh mouth open 0..1
  kneel?: boolean;   // kneeling: robes stop at the ground (bodyTex kneel variant)
  af?: number;   // arms drawn IN FRONT of the head: 1 = right, 2 = left, 3 = both (facepalm, cower)
};
const NUM: (keyof Pose)[] = ['x', 'y', 'sq', 'lean', 'tilt', 'tsy', 'sh', 'hd', 'hy', 'turn', 'look', 'lookY', 'brow', 'hat', 'stL', 'stR', 'sweat', 'swing', 'rz', 'ox', 'oy', 'hsq', 'hatX', 'hatR', 'jit', 'lo'];
const base = (): Pose => ({x: 0, y: 0, sq: 1, lean: 0, tilt: 0, tsy: 1, sh: 0, hd: 0, hy: 0, turn: 0, look: 0, lookY: 0, brow: 0, hat: 0,
  aL: [0.08, 0.06, 0], aR: [0.08, 0.06, 0], lL: [0.03, 0, 0, 0], lR: [0.03, 0, 0, 0], stL: 1, stR: 1, hL: 'fist', hR: 'fist', expr: 'neutral', vis: 'rest', blink: false, sweat: 0, swing: 0,
  rz: 0, ox: 0, oy: 0, hsq: 1, hatX: 0, hatR: 0, jit: 0, lo: 0});
function blend(a: Pose, b: Pose, k: number): Pose {
  const o = {...(k < 0.5 ? a : b)} as Pose; o.af = b.af; o.kneel = b.kneel;
  for (const n of NUM) (o as any)[n] = lerp(a[n] as number, b[n] as number, k);
  const la = <T extends number[]>(x: T, y: T) => x.map((v, i) => lerp(v, y[i], k)) as T;
  o.aL = la(a.aL, b.aL); o.aR = la(a.aR, b.aR); o.lL = la(a.lL, b.lL); o.lR = la(a.lR, b.lR);
  // legs keep their lift >= 0
  o.lL[3] = Math.max(0, o.lL[3]); o.lR[3] = Math.max(0, o.lR[3]);
  return o;
}

type Ctx = {f: number; t: number; lf: number; s: number; view: View; pace: number; dir: number; pointUp: boolean; scale: number; acc: number[]; style: number; c: PersonP};
// hands-to-target helpers (front view, torso frame relative to hips)
const armIK = (tx: number, ty: number, bend: 1 | -1, side: View = 'front'): Arm => {
  const sx = side === 'side' ? 0.02 : SK.SX; const [a, b] = ik(tx, ty, sx, SK.SY, SK.UA, SK.FA, bend); return [a, b, 0];
};
const HIP_HAND: Arm = armIK(0.2, 0.03, 1);
const BELLY: Arm = armIK(0.06, 0.12, 1);
const HEAD_Y = SK.NECK + SK.HC;

function legSide(ph: number, amp: number, knee = 0.9): Leg {
  const th = amp * Math.sin(ph), sw = pos(Math.cos(ph));
  return [th, -(0.05 + knee * sw * sw), -0.45 * pos(-Math.sin(ph)) * pos(Math.cos(ph) + 0.2), 0];
}
const legFront = (ph: number, lift = 0.3): Leg => [0.035, 0, 0, lift * Math.pow(pos(Math.cos(ph)), 2)];

/** idle: PLANTED. Held per-character head roll, relaxed arms, a barely visible breath (no sway, no random glances) */
function idle(c: Ctx): Pose {
  const p = base(), s = c.s;
  const br = Math.sin((TAU * c.t) / 3.6 + s);
  p.tsy = 1 + 0.004 * br; p.hy = 0.0015 * br;
  p.hd = c.c.tilt ?? (hash(s * 5.3) - 0.5) * 0.14;
  const ah = 0.07 + 0.04 * hash(s * 2.1);
  p.aL = [ah, 0.06 + 0.05 * hash(s * 3.3), 0]; p.aR = [ah + 0.02, 0.08, 0];
  p.lL = [0.035, 0, 0, 0]; p.lR = [0.04, 0, 0, 0];
  if (c.view === 'side') { p.lL = [0.06, -0.06, 0, 0]; p.lR = [-0.05, -0.04, 0, 0]; p.aL = [-0.08, 0.15, 0]; p.aR = [0.06, 0.18, 0]; }
  return p;
}
function walk(c: Ctx, amp = 1, pace = c.pace): Pose {
  const p = idle(c), ph = TAU * pace * c.t + c.s * 2;
  p.look = 0; p.hd = 0;
  if (c.view === 'side') {
    p.lR = legSide(ph, 0.44 * amp); p.lL = legSide(ph + Math.PI, 0.44 * amp);
    p.aR = [-0.5 * amp * Math.sin(ph - 0.3), 0.18 + 0.45 * pos(-Math.sin(ph - 0.7)), 0];
    p.aL = [0.5 * amp * Math.sin(ph - 0.3), 0.18 + 0.45 * pos(Math.sin(ph - 0.7)), 0];
    p.lean = 0.06 * amp; p.hd = -0.035 * Math.sin(2 * ph - 0.9 - 0.4);   // head lags ~2 f
  } else {
    p.lR = legFront(ph, 0.3 * amp); p.lL = legFront(ph + Math.PI, 0.3 * amp);
    p.x = 0.018 * Math.sin(ph); p.tilt = -0.035 * Math.sin(ph);
    p.aR = [0.12 + 0.09 * Math.sin(ph - 0.3), 0.22 + 0.18 * Math.sin(ph + 0.2), 0]; p.aL = [0.12 - 0.09 * Math.sin(ph - 0.3), 0.22 - 0.18 * Math.sin(ph + 0.2), 0];
    p.hd = 0.045 * Math.sin(ph - 1.0);
  }
  p.y = 0.016 * amp * pos(Math.cos(2 * ph));           // spring at the passing position (~2.5 % figure height)
  p.hat = 0.012 * Math.sin(2 * ph - 1.5);             // hat lags the head bob (follow-through)
  p.hy = -0.006 * Math.cos(2 * ph - 0.8);
  p.tsy = 1 + 0.018 * Math.cos(2 * ph + 0.4);
  return p;
}
/** laugh body: tilt back over 6 f, then a bob (period 8-11 f) with shoulders; 4 styles, staggered start per seed */
function laughBody(c: Ctx, style: number): Pose {
  const p = idle(c), off = 2 + Math.floor(hash(c.s * 7.7) * 4), lf = c.lf - off, k = sm(lf / 6);
  const per = [17, 13, 20, 16][style], ph = TAU * Math.max(0, lf) / per + c.s, bob = Math.pow(pos(Math.sin(ph)), 1.5);
  p.lo = lf < 0 ? 0 : 0.5 + 0.5 * Math.sin(ph);
  const side = hash(c.s * 3.1) > 0.5 ? 1 : -1;
  if (style === 0) {          // head thrown back + to the side, hands on the belly
    p.hd = side * 0.32 * k; p.hy = 0.012 * k + 0.012 * bob; p.tsy = 1 + 0.03 * bob * k; p.sh = 0.02 * bob * k; p.tilt = side * 0.05 * k;
    p.aL = blendArm(p.aL, BELLY, k); p.aR = blendArm(p.aR, BELLY, k); p.hL = p.hR = 'open';
  } else if (style === 1) {   // wheeze: bent forward, fast shake, one arm pointing at the target
    p.hy = -0.045 * k; p.tsy = 1 - 0.05 * k - 0.012 * bob; p.hd = side * 0.12 * k; p.x = 0.003 * Math.sin(ph) * k; p.sh = -0.015 * k + 0.012 * bob;
    p.aR = blendArm(p.aR, [1.45 + 0.04 * bob, 0.05, 0], k); p.hR = 'point'; p.aL = blendArm(p.aL, [0.15, 0.2, 0], k);
  } else if (style === 2) {   // belly laugh: big slow bob, head back, both hands on the belly
    p.hd = side * 0.14 * k; p.hy = 0.02 * k + 0.02 * bob; p.tsy = 1 + 0.045 * bob * k; p.y = 0.012 * bob * k; p.sh = 0.03 * bob * k;
    p.aL = blendArm(p.aL, armIK(0.08, 0.16, 1), k); p.aR = blendArm(p.aR, armIK(0.08, 0.16, 1), k); p.hL = p.hR = 'open'; p.lL = [0.08, 0, 0, 0]; p.lR = [0.08, 0, 0, 0];
  } else {                    // knee slap: bent forward, right hand slaps the thigh every second bob
    const slap = Math.pow(pos(Math.sin(ph / 2)), 3);
    p.hy = -0.03 * k; p.tsy = 1 - 0.04 * k; p.hd = side * 0.16 * k + 0.04 * bob; p.tilt = 0.06 * k;
    p.aR = blendArm(p.aR, [lerp(1.35, 0.35, slap), lerp(0.9, 0.15, slap), 0], k); p.hR = 'open'; p.aL = blendArm(p.aL, BELLY, k); p.hL = 'open';
    p.lR = [0.1, 0, 0, 0.15 * k];
  }
  return p;
}
const ACTS: Record<ActName, (c: Ctx) => Pose> = {
  idle,
  walk: (c) => walk(c),
  /** carryKeg: walking with a keg (prop 'keg') hugged in both arms in front of the belly, leaning back against the weight */
  carryKeg: (c) => { const p = walk(c); p.aR = armIK(0.06, 0.36, 1); p.aL = armIK(0.04, 0.34, 1); p.hL = p.hR = 'fist'; p.tilt = (p.tilt ?? 0) - 0.05; p.lean = -0.06; return p; },
  march: (c) => { const p = walk(c, 1.15, c.pace * 1.12), ph = TAU * c.pace * 1.12 * c.t + c.s * 2; p.hd = 0; p.lookY = 0.01; p.tsy += 0.02;
    if (c.view === 'side') { p.aR = [-0.75 * Math.sin(ph - 0.3), 0.3, 0]; p.aL = [0.75 * Math.sin(ph - 0.3), 0.3, 0]; p.lean = 0.02; } else { p.aR = [0.15 + 0.14 * Math.sin(ph), 0.9 + 0.3 * Math.sin(ph), 0]; p.aL = [0.15 - 0.14 * Math.sin(ph), 0.9 - 0.3 * Math.sin(ph), 0]; } return p; },
  pull: (c) => { const p = walk(c); if (c.view !== 'side') { p.aR = [0.42, -0.08, 0]; p.hR = 'fist'; } else p.aL = [-0.7, 0.1, 0]; return p; },
  /** talk: one beat gesture per stressed word (accents), held between them - never a timer */
  talk: (c) => {
    const p = idle(c), G: Arm[] = [[0.4, 1.35, 0.25], [0.7, 1.7, 0.2], [0.3, 0.85, 0.2], [0.55, 1.1, 0.3], [0.9, 1.95, 0.1], [0.45, 1.55, 0.3]];
    const acc = c.acc.length ? c.acc : Array.from({length: 40}, (_, i) => i * 24 + 10);
    let i = -1; for (let j = 0; j < acc.length; j++) if (acc[j] - 10 <= c.f) i = j;
    const g1 = i >= 0 ? G[Math.floor(hash(i + c.s) * G.length)] : [0.2, 0.5, 0.1] as Arm, g0 = i > 0 ? G[Math.floor(hash(i - 1 + c.s) * G.length)] : [0.12, 0.12, 0] as Arm;
    const k = i >= 0 ? (c.c.softFrom ? sm((c.f - (acc[i] - 10)) / c.c.softFrom) : snapK(c.f - (acc[i] - 10))) : 1;
    p.aR = blendArm(g0, g1, k); p.hR = 'open';
    const left = hash(c.s * 1.3) > 0.5; p.aL = left ? HIP_HAND : p.aL; p.hL = left ? 'fist' : 'fist';
    return p;
  },
  push: (c) => {
    const p = walk(c, 0.9), hy = (1.05 / c.scale) - (SK.T + SK.S + SK.FH);   // FACES: handle height relative to the (shorter) hip
    if (c.view === 'side') { p.aR = armIK(0.36, hy, -1, 'side'); p.aL = armIK(0.34, hy + 0.01, -1, 'side'); p.lean = 0.13; }
    else if (c.view === 'front') { p.aR = armIK(0.13, 0.27, 1); p.aL = armIK(0.13, 0.27, 1); p.tilt *= 0.5; }
    else { p.aR = armIK(0.16, 0.3, 1); p.aL = armIK(0.16, 0.3, 1); }
    p.hd *= 0.6; p.hR = p.hL = 'fist'; return p;
  },
  point: (c) => { const p = idle(c); p.aR = c.pointUp ? [2.75, 0.05, 0] : [1.52, 0.04, 0]; p.hR = 'point'; p.aL = HIP_HAND; p.turn = 0.25; p.look = 0.8; p.tilt -= 0.03; p.brow = 0.008; p.tsy = 1.02; return p; },
  pointUp: (c) => { const p = idle(c); p.aR = [2.25, 0.15, 0]; p.hR = 'point'; p.aL = HIP_HAND; p.lookY = 0.014; p.hd = -0.05; return p; },
  cross: (c) => { const p = idle(c); p.aR = armIK(-0.11, 0.24, 1); p.aL = armIK(-0.08, 0.21, 1); p.hd = (c.c.tilt ?? 0.07); p.tilt = 0.025; p.tsy = 1.015; return p; },
  flex: (c) => {
    const p = idle(c), e = backOut(c.lf / 8), pumpL = Math.pow(pos(Math.sin(c.f * 0.2)), 2), pumpR = Math.pow(pos(Math.sin(c.f * 0.2 + Math.PI)), 2);
    p.aL = blendArm(p.aL, [1.4 + 0.08 * pumpL, 1.9 - 0.25 * pumpL, 0], e); p.aR = blendArm(p.aR, [1.4 + 0.08 * pumpR, 1.9 - 0.25 * pumpR, 0], e);
    p.tilt = 0.04 * (pumpL - pumpR); p.tsy = 1.03 + 0.015 * (pumpL + pumpR); p.hd = -0.05 * (pumpL - pumpR);
    p.lL = [0.12, 0, 0, 0]; p.lR = [0.12, 0, 0, 0]; p.y = 0.008 * (pumpL + pumpR);
    return p;
  },
  shrug: (c) => { const p = idle(c); p.sh = 0.045; p.hy = -0.03; p.hd = 0.13; p.brow = 0.02; p.aL = [0.6, 1.35, 0.3]; p.aR = [0.6, 1.35, 0.3]; p.hL = p.hR = 'open'; return p; },
  slump: (c) => {
    const p = idle(c);
    p.tsy = 0.96; p.sh = -0.025; p.hy = -0.03; p.lookY = -0.025; p.hd = 0.05;
    p.aL = [0.02, 0.03, 0]; p.aR = [0.02, 0.03, 0]; p.stL = p.stR = 1.05;
    p.lL = [0.04, 0, 0, 0.05]; p.lR = [0.04, 0, 0, 0.05];
    return p;
  },
  bounce: (c) => {
    const p = idle(c), P = 17, u = ((c.f + c.s * 5) % P) / P, air = u < 0.72 ? Math.sin((Math.PI * u) / 0.72) : 0, land = u >= 0.72 ? Math.sin((Math.PI * (u - 0.72)) / 0.28) : 0;
    p.y = 0.13 * air; p.sq = 1 + 0.07 * air - 0.12 * land;
    const arm = 2.35 + 0.25 * Math.sin(TAU * u - 0.8);
    p.aL = [arm, 0.25 + 0.2 * land, 0]; p.aR = [arm, 0.25 + 0.2 * land, 0]; p.hL = p.hR = 'open';
    p.lL = [0.06, 0, 0, 0.18 * air]; p.lR = [0.06, 0, 0, 0.18 * air]; p.hat = 0.025 * land; p.brow = 0.012;
    return p;
  },
  cheer: (c) => { const p = idle(c), w = Math.sin(c.f * 0.4 + c.s); p.aL = [2.5 + 0.12 * w, 0.3, 0]; p.aR = [2.5 - 0.12 * w, 0.3, 0]; p.hL = p.hR = 'open'; p.y = 0.02 * pos(Math.sin(c.f * 0.4)); p.hd = 0.05 * w; return p; },
  tired: (c) => {
    const p = idle(c), pant = Math.sin((TAU * c.t) / 1.05 + c.s);
    p.tsy = 0.98 + 0.026 * pant; p.sh = 0.012 * pant - 0.02; p.hy = -0.02 + 0.008 * pant;
    p.aR = [0.0, 0.0, 0]; p.stR = 1.16; p.aL = [0.05, 0.04, 0]; p.stL = 1.04;
    p.tilt = -0.1; p.hd = 0.13; p.lookY = -0.012; p.x = -0.02;
    p.lL = [0.06, 0, 0, 0.06]; p.lR = [0.02, 0, 0, 0.02]; p.sweat = 1;
    if (c.view === 'side') { p.lean = 0.12; p.tilt = 0; p.hd = -0.1; p.aR = [-0.04, 0, 0]; p.lL = [0.05, -0.12, 0, 0]; p.lR = [-0.05, -0.12, 0, 0]; }
    return p;
  },
  tiredWalk: (c) => {
    const pace = c.pace * 0.62, p = walk(c, 0.72, pace), ph = TAU * pace * c.t + c.s * 2;
    p.tsy = 0.98 + 0.02 * Math.cos(2 * ph); p.sweat = 1; p.stR = 1.16; p.lookY = -0.015;
    if (c.view === 'side') { p.lean = 0.17; p.hd = -0.12 - 0.03 * Math.sin(2 * ph); p.aR = [-0.12 + 0.05 * Math.sin(ph), 0.02, 0]; p.aL = [0.3 * Math.sin(ph - 0.3), 0.15, 0]; }
    else { p.tilt = -0.09 + 0.03 * Math.sin(ph); p.hd = 0.12; p.aR = [0.0, 0.0, 0]; }
    p.swing = 0.12 * Math.sin(ph - 0.8);
    p.y *= 0.4; return p;
  },
  wink: (c) => { const p = idle(c); p.aR = [0.8, 1.55, 0]; p.hR = 'thumb'; p.aL = HIP_HAND; p.hd = 0.11; p.turn = 0.12; p.look = 0.25; p.tilt = 0.03; return p; },
  lookSide: (c) => { const p = idle(c), d = c.dir; p.turn = 0.4 * d; p.look = 0.9 * d; p.hd = -0.05 * d; return p; },
  think: (c) => { const p = idle(c); p.aR = armIK(0.04, HEAD_Y - SK.RY * 0.92, 1); p.aL = armIK(-0.13, 0.17, 1); p.hd = 0.09; p.look = 0.7; p.lookY = 0.012; p.turn = 0.12; return p; },
  present: (c) => { const p = idle(c); p.aL = [1.05, 0.5, 0.2]; p.aR = [1.05, 0.5, 0.2]; p.hL = p.hR = 'open'; p.tsy = 1.02; return p; },
  reachOut: (c) => { const p = idle(c); p.aR = [1.65, 0.55, 0.15]; p.hR = 'open'; p.aL = HIP_HAND; p.tsy = 1.01; p.hd = -0.03; return p; },   // v9 (twobombs): open hand raised toward something at head height
  handOut: (c) => { const p = idle(c); p.aR = [1.2, 0.45, 0.2]; p.hR = 'open'; p.aL = HIP_HAND; p.tsy = 1.01; return p; },
  proud: (c) => { const p = idle(c); p.aL = HIP_HAND; p.aR = HIP_HAND; p.tsy = 1.035; p.hd = 0.06; p.lookY = 0.008; p.lL = [0.09, 0, 0, 0]; p.lR = [0.09, 0, 0, 0]; return p; },
  hips: (c) => { const p = idle(c); p.aL = HIP_HAND; p.aR = HIP_HAND; p.tsy = 1.03; p.sh = 0.01; p.lL = [0.1, 0, 0, 0]; p.lR = [0.1, 0, 0, 0]; return p; },
  chinUp: (c) => { const p = idle(c); p.aL = armIK(-0.1, 0.12, 1); p.aR = armIK(-0.06, 0.1, 1); p.lookY = 0.016; p.hd = -0.08; p.hy = 0.01; p.tsy = 1.03; return p; },
  eureka: (c) => { const p = idle(c); p.aR = [2.95, 0.05, 0]; p.hR = 'point'; p.aL = HIP_HAND; p.lookY = 0.015; p.look = 0.4; p.brow = 0.015; return p; },
  wave: (c) => { const p = idle(c); p.aR = [2.3, 0.35 + 0.4 * Math.sin(c.f * 0.55), 0]; p.hR = 'open'; p.hd = 0.05; return p; },
  armsUp: (c) => { const p = idle(c), hop = c.lf >= 5 && c.lf < 13 ? Math.sin(Math.PI * (c.lf - 5) / 8) : 0; p.aL = [2.15, 0.5, 0]; p.aR = [2.1, 0.55, 0]; p.hL = p.hR = 'open'; p.y = 0.07 * hop; p.sq = 1 + 0.06 * hop; p.hy = 0.01; return p; },
  fistShake: (c) => { const p = idle(c), sh = c.lf > 6 ? Math.sin((c.lf - 6) * 0.62) : 0; /* ~3 Hz shake: 8 Hz read as the head vibrating */ p.aR = [1.9 + 0.1 * sh, 1.3 - 0.15 * sh, 0]; p.hR = 'fist'; p.aL = [0.35, 0.3, 0]; p.hL = 'fist'; p.tsy = 1.02 + 0.008 * sh; p.hd = 0.015 * sh; p.lookY = 0.006; return p; },
  recoil: (c) => { const p = idle(c), j = c.lf < 3 ? Math.sin(Math.PI * c.lf / 3) : 0; p.aL = [0.95, 1.55, 0.3]; p.aR = [0.9, 1.6, 0.3]; p.hL = p.hR = 'open'; p.tilt = -0.1; p.hd = 0.1; p.hy = -0.02; p.tsy = 0.97; p.y = 0.04 * j; p.x = -0.04; return p; },
  /** shield: ONE forearm thrown across the face (eyes stay readable above it), the other arm flung back for balance, knees bent */
  shield: (c) => { const p = idle(c), tr = Math.sin(c.f * 2.9); p.aL = [2.55, 1.55, 0]; p.af = 3; p.hL = 'fist'; p.aR = [2.3, 1.8, 0]; p.hR = 'fist'; p.lL = [0.42, -0.75, 0.33, 0.45]; p.lR = [0.4, -0.72, 0.32, 0.45]; p.hy = -0.05; p.sh = 0.025; p.tsy = 0.9; p.hd = -0.12; p.x = 0.004 * tr; p.lean = -0.14; return p; },   /* v15: elbow UP at eye height, forearm across in front of the face, knees bent out, leaning back */
  cower: (c) => { const p = idle(c), tr = Math.sin(c.f * 2.9); p.aL = armIK(-0.09, 0.5, 1); p.aR = armIK(-0.07, 0.53, 1); p.af = 3; p.hL = p.hR = 'open'; p.lL = [0.12, 0, 0, 0.5]; p.lR = [0.12, 0, 0, 0.5]; p.hy = -0.06; p.sh = 0.03; p.tsy = 0.92; p.hd = 0.1; p.x = 0.004 * tr; p.lookY = 0.01; return p; },
  tremble: (c) => { const p = idle(c), tr = Math.sin(c.f * 2.9); p.aL = armIK(0.0, 0.26, 1); p.aR = armIK(0.02, 0.28, 1); p.lL = [0.06, 0, 0, 0.2]; p.lR = [0.06, 0, 0, 0.2]; p.tsy = 0.96; p.x = 0.005 * tr; p.hd = 0.01 * tr; return p; },
  laugh: (c) => laughBody(c, c.style),
  kneeSlap: (c) => laughBody(c, 3),
  bellyLaugh: (c) => laughBody(c, 2),
  wheeze: (c) => laughBody(c, 1),
  pointLaugh: (c) => laughBody(c, 1),
  facepalm: (c) => { const p = idle(c), sh = Math.sin(c.f * 0.5) * 0.02; p.aR = armIK(0.02, HEAD_Y - 0.02, 1); p.hR = 'open'; p.af = 1; p.aL = BELLY; p.hd = 0.14 + sh; p.hy = -0.03; p.tsy = 0.97; p.lookY = -0.02; return p; },
  jawDrop: (c) => { const p = idle(c); p.aL = [0.0, 0.0, 0]; p.aR = [0.0, 0.0, 0]; p.stL = p.stR = 1.06; p.tsy = 1.03; p.hy = 0.012; p.hd = 0; p.hL = p.hR = 'open'; return p; },
  /** thrown flat on the back (bell-ringer struck): jolt 2 f, fall 8 f (rz to 90 deg), bounce, lie with legs up; hat knocked off */
  flat: (c) => {
    const p = idle(c), lf = c.lf;
    const jolt = lf < 3 ? Math.sin(Math.PI * lf / 3) : 0, fall = cl((lf - 2) / 8), ff = fall * fall;
    // impact at lf 10: 2-frame squash, two decaying bounces, body roll overshoot, limbs flop a beat after the body
    const t = lf - 10, hit = t >= 0;
    const hop = hit ? Math.abs(Math.sin(Math.PI * t / 6)) * Math.exp(-t / 4.5) * (t < 12 ? 1 : 0) : 0;
    const squash = hit && t < 3 ? 1 - t / 3 : 0, stretch = hit && t >= 2 && t < 6 ? Math.sin(Math.PI * (t - 2) / 4) : 0;
    const lag = (d: number) => hit && t >= d ? Math.sin(Math.PI * (t - d) / 5) * Math.exp(-(t - d) / 5) : 0;
    const legFlop = lag(1.5), armFlop = lag(2.5), headFlop = lag(1);
    p.y = 0.12 * jolt + 0.075 * hop; p.sq = 1 + 0.1 * jolt - 0.16 * squash + 0.05 * stretch;
    p.rz = (Math.PI / 2) * ff + (hit ? 0.07 * Math.sin(Math.PI * Math.min(t, 8) / 8) * Math.exp(-t / 6) : 0); p.oy = 0.16 * sm(fall * 1.4);
    p.aL = [lerp(1.9, 2.85, fall) + 0.2 * armFlop, 0.2 - 0.15 * armFlop, 0]; p.aR = [lerp(1.9, 0.45, fall) + 0.25 * armFlop, 0.3 + 0.2 * armFlop, 0];   /* arms flop onto the floor (one flung past the head, one along the body) - a 90-degree arm read as an antenna */ p.hL = p.hR = 'open';
    p.lL = [lerp(0.06, 0.55, ff) + 0.3 * legFlop, -0.25 * ff - 0.35 * legFlop, 0, 0]; p.lR = [lerp(0.06, 0.35, ff) + 0.22 * legFlop, -0.5 * ff - 0.3 * legFlop, 0, 0];
    p.hd = -0.25 * ff + 0.12 * headFlop; p.hat = 0.22 * Math.sin(Math.PI * cl(lf / 14)) + 0.05 * cl((lf - 14) / 4); p.hatX = -0.18 * cl(lf / 14); p.hatR = 1.4 * cl(lf / 14);
    return p;
  },
  /** tumble: blown off his feet - 16 f airborne (caller moves him along the arc): body spins back past flat (~125 deg) and settles,
   *  arms and legs trail and flail, knees bent; then lands exactly like 'flat' (squash, bounces, limb flop) */
  /** getUp: from lying flat (as 'flat' ends: rz 90 deg, oy 0.16) he pushes up on both hands, rolls up onto his knees, then stands (22 f) */
  getUp: (c) => {
    /* v6: one continuous ~1 s move, no holds: stir (head lifts, hands find the floor) -> push up on both hands (body tips up)
       -> onto his knees -> rises to standing. Every phase eases into the next (blend), so nothing pops. */
    const GU = 30, u = cl(c.lf / GU);
    const push = sm(cl((u - 0.08) / 0.47)), knee = sm(cl((u - 0.35) / 0.35)), rise = sm(cl((u - 0.62) / 0.38));
    const kp = kneelPose(c); kp.rz = 0; kp.oy = 0;
    const p = rise > 0 ? blend(kp, idle(c), rise) : kp;
    p.rz = (Math.PI / 2) * (1 - (0.62 * push + 0.38 * knee)); p.oy = 0.16 * (1 - (0.6 * push + 0.4 * knee));
    const hand = 1 - rise;
    if (hand > 0.01) {
      const aL = armIK(-0.22, 0.02 + 0.16 * push, 1), aR = armIK(0.22, 0.02 + 0.16 * push, 1);
      p.aL = p.aL.map((v, i) => v + (aL[i] - v) * hand) as typeof p.aL; p.aR = p.aR.map((v, i) => v + (aR[i] - v) * hand) as typeof p.aR;
      if (hand > 0.5) p.hL = p.hR = 'open';
    }
    p.hd = -0.08 * Math.sin(Math.PI * cl(u / 0.3)) * (1 - push) + 0.06 * Math.sin(Math.PI * push) * (1 - rise);   // stir: head lifts first
    p.tilt = 0.12 * (1 - rise); p.sq = 1 - 0.05 * Math.sin(Math.PI * rise);
    return p;
  },
  /** getUp2 (opt-in): readable key poses over 36 f, each eased into the next - lying (hands find the floor) -> pushes up on
   *  both hands (body ~45 deg) -> onto one knee, upright -> stands. Starts from 'flat''s settled pose, so no pop on entry. */
  getUp2: (c) => {
    const N = c.c.getUpLen ?? 36, u = cl(c.lf / N), F = ACTS.flat({...c, lf: 999}), H = !!c.c.getUpLen;   /* opt-in getUpLen: a held knee beat (head shake) before the rise */
    const stir = sm(cl(u / (H ? 0.15 : 0.2))), push = H ? sm(cl((u - 0.08) / 0.24)) : sm(cl((u - 0.1) / 0.3)), knee = H ? sm(cl((u - 0.3) / 0.2)) : sm(cl((u - 0.38) / 0.24)), rise = H ? sm(cl((u - 0.68) / 0.32)) : sm(cl((u - 0.72) / 0.28));
    const kp = kneelPose(c); kp.rz = 0; kp.oy = 0;
    const low = blend(F, kp, knee), p = rise > 0 ? blend(low, idle(c), rise) : low;
    p.rz = (Math.PI / 2) * (1 - 0.55 * push - 0.45 * knee); p.oy = 0.16 * (1 - 0.6 * push - 0.4 * knee);
    const fl = 0.02 + 0.16 * push;
    p.aL = blendArm(blendArm(F.aL, armIK(-0.22, fl, 1), stir), p.aL, rise); p.aR = blendArm(blendArm(F.aR, armIK(0.22, fl, 1), stir), p.aR, rise);
    if (rise < 0.5) p.hL = p.hR = 'open';
    p.hd = 0.1 * stir * (1 - knee) + 0.04 * Math.sin(Math.PI * knee) * (1 - rise); p.tilt = 0.12 * (1 - rise); p.sq = 1 - 0.05 * Math.sin(Math.PI * rise);
    p.hat = F.hat * (1 - stir); p.hatX = F.hatX * (1 - stir); p.hatR = F.hatR * (1 - stir);
    if (H) { const hk = cl((u - 0.5) / 0.18); if (hk > 0 && hk < 1) { const e = Math.sin(Math.PI * hk); p.turn = (p.turn ?? 0) + 0.22 * e * Math.sin(hk * TAU * 1.5); p.hy = (p.hy ?? 0) - 0.015 * e; } }
    return p;
  },
  tumble: (c) => {
    const FL = 16, lf = c.lf;
    if (lf >= FL) return ACTS.flat({...c, lf: lf - FL + 10});
    const p = idle(c), u = cl(lf / FL), f = c.f;
    p.rz = (Math.PI / 2) * sm(u) + 0.62 * Math.sin(Math.PI * u); p.oy = 0.16 * sm(u * 1.4); p.sq = 1 + 0.05 * Math.sin(Math.PI * u);
    p.aL = [2.5 + 0.45 * Math.sin(f * 0.9) - 0.6 * u, 0.5 + 0.35 * Math.sin(f * 0.7 + 1), 0]; p.aR = [2.1 + 0.5 * Math.sin(f * 0.8 + 2) - 0.5 * u, 0.7 + 0.3 * Math.sin(f * 0.6), 0]; p.hL = p.hR = 'open';
    p.lL = [0.45 + 0.35 * Math.sin(f * 0.85), -0.75 - 0.2 * Math.sin(f * 0.6), 0, 0]; p.lR = [0.15 + 0.3 * Math.sin(f * 0.85 + 2.2), -0.95, 0, 0];
    p.hd = -0.22 * u + 0.06 * Math.sin(f * 0.9); p.hat = 0.3 * u; p.hatX = -0.25 * u; p.hatR = 2 * u;
    return p;
  },
  /** spread: lying spread-eagle (use with lie: 1) - arms flung up and out, legs apart, small twitch */
  spread: (c) => { const p = idle(c), tw = c.lf > 20 ? 0.04 * Math.sin(c.lf * 0.5) * Math.exp(-(c.lf - 20) / 30) : 0; p.aL = [1.95 + tw, 0.4, 0]; p.aR = [1.85 - tw, 0.5, 0]; p.hL = p.hR = 'open'; p.lL = [0.5, -0.1, 0, 0]; p.lR = [0.45, -0.12, 0, 0]; p.hd = 0.12; p.tsy = 1; return p; },
  /** holdCross: crucifix (prop 'crucifix') held up in front of the chest, elbow bent, other hand on the hip */
  holdCross: (c) => { const p = idle(c); p.aL = armIK(0.36, 0.16, 1); p.hL = 'fist'; p.aR = HIP_HAND; p.hR = 'fist'; p.tsy = 1.02; return p; },   // cross in the FRONT (left) hand
  /** raiseCross: crucifix thrust up at the sky (arm high, slight lean back), eyes up */
  raiseCross: (c) => { const p = idle(c), lf = c.lf, hold = armIK(0.36, 0.16, 1), dip = armIK(0.36, 0.1, 1), up: Arm = [2.45, 0.35, 0];
    // 3-frame anticipation dip, then an 8-frame ease-out arc up with a small overshoot and settle
    const a = lf < 3 ? blendArm(hold, dip, sm(lf / 3)) : (() => { const u = cl((lf - 3) / 8), e = 1 - Math.pow(1 - u, 3), ov = lf > 11 ? 0.08 * Math.sin(Math.PI * cl((lf - 11) / 6)) : 0; return blendArm(dip, up, e + ov); })();
    p.aL = a; p.hL = 'fist'; p.aR = HIP_HAND; p.hR = 'fist'; p.tilt = 0.04; p.lookY = 0.012; p.tsy = 1.03; p.hd = -0.04; return p; },
  crouch: (c) => { const p = idle(c); p.lL = [0.14, 0, 0, 0.6]; p.lR = [0.14, 0, 0, 0.6]; p.tsy = 0.96; p.aL = [0.45, 0.6, 0]; p.aR = [0.5, 0.65, 0]; p.hd = 0.05; p.lookY = -0.01;
    if (c.view === 'side') { p.lL = [-0.9, 1.6, 0, 0]; p.lR = [-0.7, 1.4, 0, 0]; p.lean = 0.25; } return p; },
  /** holding an object out at arm's length (glass drop between finger and thumb): straight arm, body leans away, eyes on it */
  /** holdUp: pinch raised beside the face (fingertips pointing outward), eyes on it - prop hangs from the pinch tip */
  holdUp: (c) => { const p = idle(c); const a = armIK(0.43, HEAD_Y - 0.04, 1); p.aR = [a[0], a[1], Math.PI * 0.5 - a[0] - a[1]]; p.hR = 'pinch'; p.af = 1; p.aL = BELLY; p.turn = 0.3; p.look = 0.85; p.lookY = 0.004; p.hd = -0.05; p.tilt = -0.02; return p; },
  /** reach: arm extends toward c.reach (computePose solves the target) and stays out, open hand */
  reach: (c) => { const p = idle(c); p.aR = [1.5, 0.0, 0]; p.hR = 'open'; p.turn = 0.25; p.look = 0.8; p.tilt = -0.03; return p; },
  kneel: (c) => kneelPose(c),
  /** kneelHammer: kneeling, hammer overhead and down onto a point in front of the knee. Cycle KNEEL_HAMMER.period (24 f);
   *  impact on lf = KNEEL_HAMMER.impact (10) + n*period: raise 8 f (anticipation), 2-f strike with overshoot, 3-f impact hold
   *  with body squash, small recoil bounce, recover. Start the act `impact` frames before the hit you want. */
  kneelHammer: (c) => {
    const p = kneelPose(c), P = KNEEL_HAMMER.period, u = ((c.lf % P) + P) % P, side = c.view === 'side';
    const UP = side ? 3.55 : 2.45, HIT = side ? 0.6 : 0.62, READY = side ? 2.2 : 1.7;
    let a0: number, el: number, lean = 0, sq = 0;
    if (u < 8) { const k = sm(u / 8); a0 = lerp(READY, UP, k); el = lerp(0.6, side ? 0.25 : 0.75, k); lean = -0.06 * k; }            // anticipation: up and back
    else if (u < 10) { const k = (u - 8) / 2; a0 = lerp(UP, HIT - 0.12, k * k); el = lerp(0.25, 0.05, k); lean = lerp(-0.06, 0.12, k); }   // strike (accelerating)
    else if (u < 13) { a0 = HIT - 0.12 + 0.04 * (u - 10); el = 0.05; lean = 0.12; sq = u < 12 ? 1 : 0.5; }                     // impact + hold
    else if (u < 16) { const k = (u - 13) / 3; a0 = lerp(HIT, HIT + 0.35, Math.sin(Math.PI * k)); el = 0.1; lean = 0.1; }         // recoil bounce
    else { const k = sm((u - 16) / 8); a0 = lerp(HIT, READY, k); el = lerp(0.1, 0.6, k); lean = lerp(0.1, 0, k); }               // recover
    p.aR = [a0, el, 0]; p.hR = 'fist'; p.af = side ? 0 : 0;
    p.aL = side ? [0.4, 0.6, 0] : [0.45, 0.5, 0]; p.hL = 'open';
    if (side) p.lean += lean * 1.4; else { p.tilt += -lean * 0.5; p.hy += -0.04 * lean / 0.12; }
    p.tsy *= 1 - 0.035 * sq; p.hsq = 1 - 0.03 * sq; p.lookY = -0.012; p.hd += 0.04 * lean;
    return p;
  },
  holdOut: (c) => { const p = idle(c); p.aR = [1.5, -0.02, -0.05]; p.hR = 'pinch'; p.aL = BELLY; p.tilt = -0.04; p.turn = 0.25; p.look = 0.7; p.lookY = -0.004; p.hd = -0.06; return p; },
  /** hammer: loop of 24 f - raise behind the head (8 f anticipation), 2 f strike with overshoot, 3 f impact hold, recover */
  hammer: (c) => {
    const p = idle(c), u = ((c.lf % 24) + 24) % 24;
    let a: number;
    if (u < 8) a = sm(u / 8) * 1.0;             // 0 -> raised
    else if (u < 10) a = lerp(1.0, -0.12, (u - 8) / 2);
    else if (u < 13) a = -0.12;                  // impact hold
    else a = -0.12 + 0.12 * sm((u - 13) / 6);
    p.aR = [lerp(1.0, 2.85, pos(a)) + Math.min(0, a) * 1.5, lerp(0.35, 1.2, pos(a)), 0]; p.hR = 'fist';
    p.aL = [0.35, 0.4, 0]; p.tilt = 0.06 * a; p.tsy = 1 + 0.02 * a - (u >= 10 && u < 13 ? 0.03 : 0); p.hd = -0.05 * a; p.lookY = -0.006;
    p.lL = [0.1, 0, 0, 0]; p.lR = [0.1, 0, 0, 0];
    return p;
  },
  aim: (c) => { const p = idle(c); p.aR = [1.56, 0.0, -0.05]; p.hR = 'fist'; p.aL = [1.25, 0.55, 0]; p.hL = 'fist'; p.turn = 0.3; p.look = 0.9; p.hd = -0.1; p.tilt = 0.03; p.lL = [0.1, 0, 0, 0]; p.lR = [0.1, 0, 0, 0]; return p; },
  /** snatch: cock back 4 f, 1-frame lunge out (open hand), grab (fist) at 6-7, yank back to the chest by 14 */
  snatch: (c) => {
    const p = idle(c), lf = c.lf;
    if (lf < 5) { p.aR = blendArm(p.aR, [0.3, 1.9, 0], sm(lf / 4)); p.hR = 'fist'; p.tilt = 0.03 * sm(lf / 4); }
    else if (lf < 8) { p.aR = [1.6, 0.0, 0]; p.hR = lf < 6 ? 'open' : 'fist'; p.tilt = -0.05; p.x = 0.03; }
    else { const k = sm((lf - 8) / 6); p.aR = blendArm([1.6, 0.0, 0], [0.55, 2.05, 0], k); p.hR = 'fist'; p.tilt = lerp(-0.05, 0.03, k); p.x = lerp(0.03, -0.01, k); }
    p.aL = [0.2, 0.3, 0]; p.turn = 0.25; p.look = 0.8;
    return p;
  },
  /** yell: planted, leaning in, fists clenched; stressed words pump the right fist (see accents) */
  yell: (c) => { const p = idle(c); p.aL = [0.3, 0.45, 0]; p.aR = [0.35, 0.5, 0]; p.hL = p.hR = 'fist'; p.tsy = 1.03; p.hy = 0.006; p.lL = [0.09, 0, 0, 0]; p.lR = [0.09, 0, 0, 0]; return p; },
  nod: (c) => { const p = idle(c), u = (c.lf % 14) / 14; p.hy = -0.022 * Math.pow(Math.sin(Math.PI * u), 2); p.lookY = -0.01 * Math.sin(Math.PI * u); return p; },
  headShake: (c) => { const p = idle(c), u = c.lf / 18; p.turn = 0.3 * Math.sin(TAU * u * 1.5) * (1 - sm(u - 1.5)); p.look = p.turn * 1.5; return p; },
  /** both hands clamped over the ears, crouched, wincing head shake (deafening blast / burst eardrums) */
  /** drawPlan: pencil hand (R, pinch) down on the table in front of the belly, small drawing strokes; head bent over the plan */
  drawPlan: (c) => { const p = idle(c), w = Math.sin(c.f * 0.55), v = Math.sin(c.f * 1.1 + 0.6); p.aR = armIK(0.26 + 0.025 * w, 0.26 + 0.012 * v, 1); p.hR = 'pinch'; p.af = 1; p.aL = BELLY; p.hL = 'open'; p.lookY = -0.012; p.hd = -0.03 + 0.01 * w; p.tilt = 0.03; return p; },
  /* twobombs v7: one hand (his right arm, which draws screen-right when facing us) raised to the cheek / bandage, elbow out, the head leans into it */
  cheek: (c) => { const p = idle(c), w = Math.sin(c.f * 0.9) * 0.008; p.aR = armIK(0.25, HEAD_Y - 0.1 + w, -1); p.hR = 'open'; p.af = 3; p.hd = 0.07; p.sh = 0.012; return p; },
  earsClamp: (c) => { const p = idle(c), tr = Math.sin(c.f * 2.3); p.aL = armIK(0.27, HEAD_Y - 0.02, -1); p.aR = armIK(0.27, HEAD_Y - 0.01, -1); p.hL = p.hR = 'open'; p.af = 3; /* elbows OUT (bend -1): arms rise outside the head, never cross the face */ p.lL = [0.14, 0, 0, 0.6]; p.lR = [0.14, 0, 0, 0.6]; p.tsy = 0.95; p.hd = 0.03 * tr; p.sh = 0.02; p.hy = -0.02; return p; },
  scratch: (c) => { const p = idle(c), w = Math.sin(c.f * 1.1) * 0.03; p.aR = armIK(0.16, HEAD_Y + 0.04 + w, 1); p.hR = 'open'; p.aL = [0.12, 0.1, 0]; p.hd = 0.13; p.sh = 0.015; return p; },
  /** bell-ringer pulling the rope: hands high, yank down, rise with the rope (period 30 f) */
  /** gripRope: both fists clamped on the rope at chest height, in front of the robe (so the shock visibly enters the hands) */
  gripRope: (c) => { const p = idle(c); p.aR = armIK(0.3, 0.34, 1); p.aL = armIK(-0.26, 0.27, -1); p.hL = p.hR = 'fist'; p.af = 3; p.tsy = 0.99; p.lookY = 0.008; return p; },
  ringRope: (c) => {
    const p = idle(c), u = ((c.lf + c.s * 3) % 30) / 30, pull = u < 0.35 ? sm(u / 0.35) : 1 - sm((u - 0.35) / 0.65);
    const hy = lerp(0.72, 0.36, pull);
    p.aR = armIK(0.34, hy, 1); p.aL = armIK(-0.3, hy - 0.1, -1); p.hL = p.hR = 'fist';   // hands on the rope to one side of the head (a rope down the centre line crossed his face)
    p.y = 0.04 * (1 - pull); p.tsy = 1 - 0.03 * pull; p.hd = 0.05 * pull; p.lookY = 0.012 * (1 - pull);
    p.lL = [0.08, 0, 0, 0.15 * pull]; p.lR = [0.08, 0, 0, 0.15 * pull];
    return p;
  },
  clap: (c) => { const p = idle(c), u = Math.pow(pos(Math.sin(c.f * 0.75)), 2); p.aR = armIK(0.03 + 0.1 * u, 0.28, 1); p.aL = armIK(0.03 + 0.1 * u, 0.28, 1); p.hL = p.hR = 'open'; return p; },
  lookUp: (c) => { const p = idle(c); p.lookY = 0.02; p.hd = -0.06; p.hy = 0.005; return p; },
  /** twobombs v15: an ACTED look up - head tips back, eyes roll to the top of the eye, chest lifts */
  lookUpBig: (c) => { const p = idle(c); p.lookY = 0.08; p.hd = -0.7; p.hy = 0.02; p.tsy = 1.03; p.lean = -0.1; return p; },   /* v17 (twobombs only): ~40 deg head tilt back, chin up */
  bow: (c) => { const p = idle(c); p.hy = -0.06; p.lookY = -0.02; p.tsy = 0.95; p.aR = BELLY; p.aL = [0.3, 0.2, 0]; p.hR = 'open'; return p; },
};
function blendArm(a: Arm, b: Arm, k: number): Arm { return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }
/** acts that run their own entry timeline (no anticipation curve on top) */
const SELF = new Set<ActName>(['getUp2', 'carryKeg', 'raiseCross', 'flat', 'snatch', 'reach', 'hammer', 'laugh', 'kneeSlap', 'bellyLaugh', 'wheeze', 'pointLaugh', 'walk', 'march', 'tiredWalk', 'push', 'pull', 'bounce', 'ringRope', 'talk', 'recoil']);
const LAUGHS = new Set<ActName>(['laugh', 'kneeSlap', 'bellyLaugh', 'wheeze', 'pointLaugh']);

/** both hands on the cart handle bar (world), solved per view by 2-bone IK; weight c.hold.k blends from the action's own arms */
function applyGrip(p: Pose, c: PersonP, view: View, dir: number, cam: THREE.Vector3, S: number) {
  const yaw = Math.atan2(cam.x - c.p[0], cam.z - c.p[2]), h = c.hold!, sc = (h.sc ?? 1) * CART_K, k = h.k ?? 1; if (k <= 0) return;
  const side = view === 'side', sq = Math.sqrt(p.sq), sx = dir * S / sq, sy = S * p.sq;
  const drop = (l: Leg) => SK.T * (1 - l[3]) * Math.cos(l[0]) + SK.S * Math.cos(l[0] + l[1]) + SK.FH;
  const hipY = Math.max(drop(p.lL), drop(p.lR)) + p.y, tr = -p.lean + p.tilt;
  const right = [Math.cos(yaw), -Math.sin(yaw)], r = h.ry;
  const hx = h.p[0] - 0.3 * sc * Math.cos(r), hz = h.p[2] + 0.3 * sc * Math.sin(r), bz = [Math.sin(r), Math.cos(r)];
  const local = (t: number): [number, number] => {
    let wx = hx + bz[0] * t * sc, wz = hz + bz[1] * t * sc, wy = 1.0 * sc;
    const nx = Math.sin(yaw), nz = Math.cos(yaw), den = (wx - cam.x) * nx + (wz - cam.z) * nz;
    if (Math.abs(den) > 1e-4) { const k2 = Math.min(3, Math.max(0.3, ((c.p[0] - cam.x) * nx + (c.p[2] - cam.z) * nz) / den)); wx = cam.x + (wx - cam.x) * k2; wz = cam.z + (wz - cam.z) * k2; wy = cam.y + (wy - cam.y) * k2; }
    wx -= c.p[0]; wz -= c.p[2];
    const x = (wx * right[0] + wz * right[1]) / sx - p.x, y = (wy + 0.03) / sy - hipY;
    return [x * Math.cos(-tr) - y * Math.sin(-tr), x * Math.sin(-tr) + y * Math.cos(-tr)];
  };
  let a = local(-0.12), b = local(0.12);
  if (a[0] > b[0]) [a, b] = [b, a];
  if (side) { a = b = local(0); }
  const solve = (t: [number, number], s: number, shx: number, st: number): Arm => {
    const [u, e] = ik(s * t[0], t[1], s * shx, SK.SY * p.tsy + p.sh, SK.UA * st, SK.FA * st, side ? -1 : 1); return [u, e, 0];
  };
  const hL = solve(a, side ? 1 : -1, side ? -0.025 : -SK.SX, p.stL), hR = solve(b, 1, side ? 0.02 : SK.SX, p.stR);
  p.aL = blendArm(p.aL, hL, k); p.aR = blendArm(p.aR, hR, k); p.hL = p.hR = 'fist';
}

/** ENGINE v1.1 CARRY: a carried basket never goes into the floor */
function applyCarry(p: Pose, c: PersonP, view: View, S: number) {
  const side = view === 'side', sy = S * p.sq, tr = -p.lean + p.tilt;
  const drop = (l: Leg) => SK.T * (1 - l[3]) * Math.cos(l[0]) + SK.S * Math.cos(l[0] + l[1]) + SK.FH;
  const hipY = Math.max(drop(p.lL), drop(p.lR)) + p.y;
  const rot = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const shx = side ? 0.02 : SK.SX, shY = SK.SY * p.tsy + p.sh, a = p.aR, st = p.stR;
  const sh = rot(shx, shY, tr); let ang = tr + a[0];
  const el = rot(0, -SK.UA * st, ang); ang += a[1];
  const wr = rot(0, -SK.FA * st, ang); ang += a[2];
  const hd = rot(0, -0.035, ang);
  const hx = sh[0] + el[0] + wr[0] + hd[0], hy = hipY + sh[1] + el[1] + wr[1] + hd[1];
  const need = 0.34 + (0.02 - c.p[1]) / sy;
  if (hy >= need) return;
  const ty = need + 0.035 - hipY, t = rot(hx, ty, -tr);
  const [u, e] = ik(t[0], t[1], shx, shY, SK.UA * st, SK.FA * st, side ? -1 : 1);
  p.aR = [u, e, 0];
}

/** legacy `talk: true` without words: plausible shapes on 2-3 frame holds (prefer `say` for real lip-sync) */
function legacyVis(f: number, s: number): Vis {
  const k = Math.floor((f + s * 5) / 2.5), h = hash(k * 7.13 + s);
  if (Math.floor((f + s * 11) / 3) % 7 === 6) return 'S';
  return h < 0.1 ? 'G' : h < 0.42 ? 'E' : h < 0.68 ? 'A' : h < 0.84 ? 'O' : 'S';
}
/** expression + blink state for frame f */
export type FaceState = {expr: Expr; shown: Expr; eye: EyeK | null; ef: number; sq: number};
export function faceState(c: PersonP, f: number, s: number): FaceState {
  let expr: Expr = c.expr ?? 'neutral', prev: Expr | undefined, ef = 999;
  if (c.faces?.length) {
    let i = -1; for (let j = 0; j < c.faces.length; j++) if (c.faces[j][0] <= f) i = j;
    if (i < 0) expr = c.faces[0][1]; else { expr = c.faces[i][1]; prev = i > 0 ? c.faces[i - 1][1] : undefined; ef = f - c.faces[i][0]; }
  } else if (c.fromExpr && c.ef !== undefined) { prev = c.fromExpr; ef = c.ef; }
  else if (c.from?.expr && c.expr && c.from.expr !== c.expr && c.lf !== undefined) { prev = c.from.expr; ef = c.lf; }
  if (!prev || prev === expr) ef = Math.min(ef, 999);
  let shown = expr, eye: EyeK | null = null, sq = 1;
  if (prev && prev !== expr && ef >= 0 && ef < 4) { shown = ef < 1 ? prev : expr; eye = ef === 0 || ef === 3 ? 'blinkHalf' : 'blink'; sq = ef < 2 ? 0.96 : 1; }
  else {
    // rare natural blinks (never on a timer you can see: one every 4-6 s, 2 f closed + 1 f half) or authored frames
    const bl = c.blinks ?? 'rare';
    let ph = -1;
    if (Array.isArray(bl)) { for (const b of bl) if (f >= b && f < b + 3) ph = f - b; }
    else if (bl === 'rare') { const per = 130 + Math.floor(hash(s * 3.1) * 50), o = Math.floor(hash(s + 9) * per); ph = (f + o) % per; if (ph > 2 || (ef < 60)) ph = -1; }
    if (ph >= 0) { const ek = EXPR[shown].e; if (!['closed', 'happy', 'lines', 'squeeze', 'spiral', 'x', 'ring'].includes(ek)) eye = ph < 2 ? 'blink' : 'blinkHalf'; }
  }
  return {expr, shown, eye, ef, sq};
}
const fxOf = (c: PersonP, fs: FaceState): Fx => ({...(EXPR[fs.shown].fx ?? {}), ...(c.fx ?? {})});

export function computePose(c: PersonP, f: number, view: View, dir: number, cam?: THREE.Vector3): Pose {
  const L = LOOKS[c.who], s = c.seed ?? (c.who.length * 1.37 + c.p[0] * 3.1 + c.p[2] * 1.7);
  const acc = [...(c.accents ?? []), ...(c.autoAccent === false ? [] : autoAccents(c.say))].map((a) => a - 4).sort((a, b) => a - b);
  const style = c.laughStyle ?? Math.floor(hash(s * 4.7) * 4);
  const ctx: Ctx = {f, t: f / 30, lf: c.lf ?? f, s, view, pace: c.pace ?? 1.45, dir, pointUp: !!c.pointUp, scale: L.scale ?? 1, acc: acc.map((a) => a + 4), style, c};
  const act = c.act ?? 'idle';
  let p = ACTS[act](ctx);
  // entering a held pose: anticipation -> 1-frame snap -> hold -> settle (from the previous act's settled pose)
  if (c.from && c.lf !== undefined && c.from.act !== act) {
    const q = ACTS[c.from.act]({...ctx, lf: 999});
    if (c.softFrom) { if (c.lf < c.softFrom) p = blend(q, p, sm(c.lf / c.softFrom)); }
    else {
    const k = SELF.has(act) ? sm(c.lf / 3) : snapK(c.lf, act === 'recoil' || act === 'armsUp' ? 3 : 5);
    if (k < 1.2 && !(SELF.has(act) && c.lf >= 3)) p = blend(q, p, k);
    }
  }
  // swapArms: gestures authored for the right (far) arm play on the near arm instead, so a point / raised hand is never hidden behind the head
  if (c.swapArms) { const t1 = p.aL; p.aL = p.aR; p.aR = t1; const t2 = p.hL; p.hL = p.hR; p.hR = t2; }
  // reach / snatch toward a world target: anticipation 4 f, extend 5 f (ease out), grab, then hold (reach) or pull back (snatch)
  if ((act === 'reach' || act === 'snatch') && c.reach && cam && view !== 'back') {
    const yaw = Math.atan2(cam.x - c.p[0], cam.z - c.p[2]), Sx = dir * (L.scale ?? 1) / Math.sqrt(p.sq), Sy = (L.scale ?? 1) * p.sq;
    const dropL = (l: Leg) => SK.T * (1 - l[3]) * Math.cos(l[0]) + SK.S * Math.cos(l[0] + l[1]) + SK.FH, hipY = Math.max(dropL(p.lL), dropL(p.lR)) + p.y, tr = -p.lean + p.tilt;
    let lx = ((c.reach[0] - c.p[0]) * Math.cos(yaw) - (c.reach[2] - c.p[2]) * Math.sin(yaw)) / Sx - p.x, ly = (c.reach[1] - c.p[1]) / Sy - hipY;
    [lx, ly] = [lx * Math.cos(-tr) - ly * Math.sin(-tr), lx * Math.sin(-tr) + ly * Math.cos(-tr)];
    const shx = view === 'side' ? 0.02 : SK.SX, shy = SK.SY * p.tsy + p.sh, d = Math.hypot(lx - shx, ly - shy), reachL = (SK.UA + SK.FA) * 0.99 + 0.04;
    if (d > reachL) { lx = shx + (lx - shx) * reachL / d; ly = shy + (ly - shy) * reachL / d; }
    const tip = handR(false) + 0.03, [u, e] = ik(lx, ly, shx, shy, SK.UA, SK.FA + tip, 1), out: Arm = [u, e, 0], back: Arm = [0.3, 1.9, 0], chest: Arm = [0.55, 2.05, 0];
    const lf = c.lf ?? f;
    if (lf < 4) { p.aR = blendArm(p.aR, back, sm(lf / 4)); p.hR = 'fist'; }
    else if (lf < 9) { p.aR = blendArm(back, out, 1 - Math.pow(1 - (lf - 4) / 5, 3)); p.hR = 'open'; }
    else if (act === 'reach' || lf < 13) { p.aR = out; p.hR = lf >= 10 ? 'fist' : 'open'; }
    else { p.aR = blendArm(out, chest, sm((lf - 13) / 8)); p.hR = 'fist'; }
    p.look = cl(lx * 3, -1, 1); p.turn = 0.3 * p.look;
  }
  // face + mouth
  const fs = faceState(c, f, s), fx = fxOf(c, fs);
  p.expr = fs.shown; p.hsq = fs.sq;
  const lip = lipAt(c.say, f);
  if (lip) { p.vis = lip.v; (p as any).vk = lip.k; }
  else if (c.talk) p.vis = legacyVis(f, s);
  else if (fx.laughMouth && LAUGHS.has(act)) p.vis = p.lo > 0.45 ? 'rest' : 'E';
  const speaking = !!lip && lip.v !== 'rest';
  // accents on stressed words (speaker): head pop + chest, yell = fist pump
  let env = 0; for (const a of acc) env += accEnv(f - a);
  if (env !== 0) {
    p.hy += 0.03 * env; p.hd += -0.045 * env * (hash(s) > 0.5 ? 1 : -1); p.tsy *= 1 + 0.025 * env; p.sq *= 1 + 0.025 * Math.min(0, env);
    if (act === 'yell' || act === 'fistShake') { p.aR = blendArm(p.aR, [1.9, 1.2, 0], cl(env)); }
    if (act === 'point') p.aR = [p.aR[0] + 0.12 * env, p.aR[1], p.aR[2]];
  }
  // yelling while speaking: head jitter +-1-2 % HW per frame
  const yell = (c.say && !Array.isArray(c.say) && c.say.yell) || act === 'yell' || EXPR[fs.shown].m === 'yell';
  if (speaking && yell) { p.hd += 0.012 * Math.sin(f * 0.42 + s); }   // smooth lean-in sway (per-frame random jitter read as shaking)
  if (fx.shake) { p.jit += 0.004 * fx.shake * Math.sin(f * 1.9 + s); }
  // listener beats
  for (const [bf, kind] of c.beats ?? []) {
    const d = f - bf; if (d < -6 || d > 40) continue;
    if (kind === 'wince' && d >= 0 && d < 5) { p.hsq *= 0.92; p.sh += 0.012; (p as any).eyeO = 'squeeze'; }
    if (kind === 'squint' && d >= 0 && d < 8) (p as any).eyeO = 'lidLow';
    if (kind === 'blink' && d >= 0 && d < 5) (p as any).eyeO = d === 0 || d === 4 ? 'blinkHalf' : 'blink';
    if (kind === 'lean') { const k = sm(d / 6) * (1 - sm((d - 26) / 8)); p.tilt += -0.1 * k * (hash(s) > 0.5 ? 1 : -1); p.hd += 0.05 * k; }
    if (kind === 'nod' && d >= 0 && d < 10) p.hy -= 0.02 * Math.sin(Math.PI * d / 10);
    if (kind === 'gasp' && d >= 0 && d < 12) { if (!speaking) { p.vis = 'O'; (p as any).vk = 0.7; } p.hy -= 0.01 * sm(d / 3); (p as any).eyeO = 'white'; p.brow += 0.01; }
    if (kind === 'pop') { const e = accEnv(d); p.hy += 0.03 * e; p.tsy *= 1 + 0.02 * e; }
    if (kind === 'flinch' && d >= 0 && d < 12) { const k = d < 2 ? d / 2 : 1 - sm((d - 2) / 10); p.x -= 0.03 * k; p.tilt -= 0.08 * k; p.hsq *= 1 - 0.05 * k; p.aL = blendArm(p.aL, [0.8, 1.5, 0.3], k); p.aR = blendArm(p.aR, [0.75, 1.55, 0.3], k); p.hL = p.hR = k > 0.3 ? 'open' : p.hR; }
    if (kind === 'shake' && d >= 0 && d < 20) { p.turn += 0.28 * Math.sin(d * 0.95) * (1 - d / 20); p.look += 0.4 * Math.sin(d * 0.95) * (1 - d / 20); }
  }
  // hunched (bell-ringer): head low and forward, round shoulders
  if (L.hunch) { p.hy -= 0.06 * L.hunch; p.sh -= 0.02 * L.hunch; p.tsy *= 1 - 0.04 * L.hunch; if (view === 'side') p.lean += 0.14 * L.hunch; else p.hd += 0.05 * L.hunch; }
  if (fx.spikes || (fx.soot && fx.smoke !== false)) p.hat += 0.07;
  if (c.hold && cam) applyGrip(p, c, view, dir, cam, L.scale ?? 1);
  if (c.basket && !c.hold) applyCarry(p, c, view, L.scale ?? 1);
  if (c.sit) { if (view === 'side') { p.lL = [-1.45, 1.4, 0, 0]; p.lR = [-1.4, 1.35, 0, 0]; } else { p.lL = [0.16, 0, 0, 0.82]; p.lR = [0.16, 0, 0, 0.82]; }
    const dr = (l: Leg) => SK.T * (1 - l[3]) * Math.cos(l[0]) + SK.S * Math.cos(l[0] + l[1]) + SK.FH; p.y += SEAT_HIP - Math.max(dr(p.lL), dr(p.lR)); }
  // FACES: gaze -> pupils + 3/4 turn + head roll
  if (view !== 'side') {
    let g: number | null = null;
    if (c.gaze === 'cam') g = 0;
    else if (c.gaze && cam) { const yaw = Math.atan2(cam.x - c.p[0], cam.z - c.p[2]), dx = (c.gaze[0] - c.p[0]) * Math.cos(yaw) - (c.gaze[2] - c.p[2]) * Math.sin(yaw);
      g = cl(dx / 0.9, -1, 1) * dir * (view === 'back' ? -1 : 1); }
    if (g !== null && c.gazeFrom && c.gazeK !== undefined && c.gazeK < 1 && cam) {
      let g0 = 0; const gf = c.gazeFrom;
      if (gf !== 'cam') { const yaw = Math.atan2(cam.x - c.p[0], cam.z - c.p[2]), dx = (gf[0] - c.p[0]) * Math.cos(yaw) - (gf[2] - c.p[2]) * Math.sin(yaw); g0 = cl(dx / 0.9, -1, 1) * dir * (view === 'back' ? -1 : 1); }
      g = g0 + (g - g0) * cl(c.gazeK, 0, 1); }
    if (g !== null) { p.look = lerp(p.look, g, 1); p.turn = lerp(p.turn, 0.55 * g, 1); p.hd += -0.13 * g + (c.gaze === 'cam' ? 0.05 * (hash(s) - 0.5) : 0); }
    else { const d0 = hash(s * 1.9) > 0.5 ? 1 : -1; p.turn += 0.22 * d0; p.look += 0.35 * d0; p.hd += -0.05 * d0; }   // never dead-front symmetric
  }
  if (c.look !== undefined) p.look = c.look;
  if (c.turn !== undefined) p.turn = c.turn;
  if (c.sweat) p.sweat = 1;
  return p;
}

const SEAT_HIP = 0.5;

// ---------- rendering ----------
const NOINK = 3;
const unit = new THREE.PlaneGeometry(1, 1);
const blobGeo = new THREE.CircleGeometry(1, 28);
const blobMat = new THREE.MeshBasicMaterial({color: '#000', transparent: true, opacity: 0.26, depthWrite: false});
const mats = new Map<string, THREE.MeshBasicMaterial>();
const TINT = new THREE.Color('#ffffff');
const FAR = 0.74;
/** FACES: heads + face layers take only FACE_LIT of the scene tint (RC faces stay white in every light) */
const FACE_LIT = 0.2, WHITE = new THREE.Color('#ffffff');
const isFace = (k: string) => /^(head|eyes|brows|mouth|acc|puff|tear|tstream|ticks|vein|blush|sweat)/.test(k);
const tintOf = (m: THREE.MeshBasicMaterial, k: string) => { const far = k.includes('#far'); if (isFace(k)) m.color.copy(WHITE).lerp(TINT, FACE_LIT).multiplyScalar(far ? 0.93 : 1); else m.color.copy(TINT).multiplyScalar(far ? FAR : 1); };
/** global light tint of all characters (mood: warm store -> blue night) */
export function setCharTint(c: THREE.Color) { TINT.copy(c); mats.forEach((m, k) => tintOf(m, k)); }
/** anti-aliased cut-out edges: the alpha test is replaced by a 1-pixel smoothstep around 0.5 (screen-space fwidth), drawn as
 *  sorted transparent with depth write. Every character is one render group (back to front) and its parts draw in painter order,
 *  so edge pixels always blend over what is behind them -> smooth, brush-like ink at any size (no stair-stepping, no halos). */
function softEdge(m: THREE.MeshBasicMaterial) {
  (m as any).userData.soft = true; m.alphaTest = 0;
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>',
    'float aw = max(fwidth(diffuseColor.a) * 0.75, 0.002);\n diffuseColor.a = smoothstep(0.5 - aw, 0.5 + aw, diffuseColor.a);\n if (diffuseColor.a < 0.01) discard;'); };
  m.customProgramCacheKey = () => 'softEdge'; return m;
}
/** painter order inside one character (reset per character render; React renders a character's subtree depth-first) */
const RO = {n: 0, g: 0};
function mat(p: PartTex, far = false, op?: number) {
  const ob = op === undefined ? -1 : Math.round(cl(op) * 10);
  const k = p.key + (far ? '#far' : '') + (ob >= 0 ? `#o${ob}` : ''); let m = mats.get(k);
  if (!m) {
    m = ob >= 0 ? new THREE.MeshBasicMaterial({map: p.tex, transparent: true, opacity: ob / 10, depthWrite: false, side: THREE.DoubleSide, toneMapped: false})
      : softEdge(new THREE.MeshBasicMaterial({map: p.tex, transparent: true, depthWrite: true, side: THREE.DoubleSide, toneMapped: !isFace(k)}));
    tintOf(m, k); mats.set(k, m);
  }
  return m;
}
const Part: React.FC<{p: PartTex; x?: number; y?: number; z?: number; sx?: number; sy?: number; far?: boolean; op?: number; rot?: number}> = ({p, x = 0, y = 0, z = 0, sx = 1, sy = 1, far, op, rot = 0}) => {
  if (op !== undefined && op <= 0.04) return null;
  const px = (p.w / 2 - p.ax) * sx, py = (p.ay - p.h / 2) * sy, ro = ++RO.n + (op !== undefined ? 5000 : 0), go = RO.g;
  if (!rot) return <mesh geometry={unit} material={mat(p, far, op)} position={[px + x, py + y, z]} scale={[p.w * sx, p.h * sy, 1]} layers={NOINK} renderOrder={ro} />;
  return <group renderOrder={go} position={[x, y, z]} rotation={[0, 0, rot]}><mesh geometry={unit} material={mat(p, far, op)} position={[px, py, 0]} scale={[p.w * sx, p.h * sy, 1]} layers={NOINK} renderOrder={ro} /></group>;
};
const IF: React.FC<{t: InkFill; sy?: number; far?: boolean; z?: number}> = ({t, sy = 1, far, z = 0}) => <><Part p={t.ink} sy={sy} far={far} z={z} /><Part p={t.fill} sy={sy} far={far} z={z + 0.0015} /></>;

const ZT: Record<View, {lL: number; lR: number; body: number; aL: number; aR: number; head: number}> = {
  front: {lL: 0, lR: 0.0004, body: 0.012, aL: 0.02, aR: 0.026, head: 0.036},
  side: {lL: -0.009, lR: 0.004, body: 0.012, aL: -0.004, aR: 0.026, head: 0.036},
  back: {lL: 0, lR: 0.0004, body: 0.012, aL: 0.003, aR: 0.006, head: 0.036},
};

/** emotion layers around the head (head-centre frame, metres). fs = frames since the effect started */
function HeadFx({fx, fs, f, s, rx, ry, view, sweat, turnX}: {fx: Fx; fs: number; f: number; s: number; rx: number; ry: number; view: View; sweat: number; turnX: number}) {
  const out: React.ReactNode[] = []; const back = view === 'back';
  // steam: 2-3 puffs per side at hat level, randomized size + timing (randomized, never an identical loop)
  const floodDone = fx.flood ? (fx.floodAt !== undefined ? f - fx.floodAt : fs) - 9 : -1;
  const st = typeof fx.steam === 'number' ? f - fx.steam : fx.steam ? floodDone - 4 : -1;
  if (st >= 0) for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
    const per = 13 + Math.floor(hash(k * 3.3 + sx + s) * 5), off = Math.floor(hash(k * 7.1 + sx * 2 + s) * per), age = (st + off) % per, born = st + off - age;
    if (born < 0 && st < off) continue;
    const u = age / per, big = 0.8 + 0.5 * hash(Math.floor((st + off) / per) * 1.7 + k + sx), sc = (0.35 + 1.0 * (1 - Math.pow(1 - u, 2))) * big * 0.78;
    out.push(<Part key={`st${sx}${k}`} p={puffTex('steam', (k + (sx > 0 ? 1 : 0)) % 3)} x={sx * (rx * 1.08 + 0.22 * u)} y={ry * 0.45 + 0.18 * u + k * 0.01} z={0.012 + k * 0.0005} sx={sc} sy={sc} op={u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4} />);
  }
  // smoke from frizzled hair (after lightning)
  if (fx.soot && fx.smoke !== false) for (let k = 0; k < 4; k++) {
    const per = 24, age = (f + k * 6 + Math.floor(s * 10)) % per, u = age / per, sc = (0.3 + 0.8 * u) * 0.6;
    out.push(<Part key={`sm${k}`} p={puffTex('smoke', k % 3)} x={(k - 1.5) * 0.09 + 0.06 * Math.sin(u * 5 + k)} y={ry * 1.25 + 0.35 * u} z={0.011 + k * 0.0004} sx={sc} sy={sc} op={0.85 * (1 - u)} />);
  }
  if (back) return <>{out}</>;
  // sweat drops: pop in (scale 1.3 -> 1 over 3 f), slide 0.02 m over 10 f, loop
  const nsw = Math.max(fx.sweat ?? 0, sweat > 0.5 ? 1 : 0);
  for (let k = 0; k < nsw; k++) {
    const per = 40, a = (fs + k * 17) % per, pop = a < 3 ? 1.3 - 0.1 * a : 1, sl = 0.025 * sm(a / 14);
    out.push(<Part key={`sw${k}`} p={sweatTex()} x={(k % 2 ? -1 : 1) * rx * (0.9 - 0.08 * k) + turnX * 0.3} y={ry * (0.48 - 0.12 * k) - sl} z={0.008} sx={pop} sy={pop} />);
  }
  // tears
  if (fx.tears === 'laugh') for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {   // jets arcing out of the squeezed eye corners
    const a = (fs + k * 3 + (sx > 0 ? 1 : 0)) % 12, u = a / 12;
    out.push(<Part key={`tl${sx}${k}`} p={tearTex()} x={turnX + sx * (0.11 + 0.17 * u)} y={-0.01 + 0.06 * u - 0.2 * u * u} z={0.009} sx={0.9 - 0.3 * u} sy={0.9 - 0.3 * u} rot={-sx * (0.6 + u)} />);
  }
  if (fx.tears === 'cry') for (const sx of [-1, 1]) {
    out.push(<Part key={`ts${sx}`} p={streamTex()} x={turnX + sx * 0.085} y={-0.02} z={0.0025} />);
    for (let k = 0; k < 2; k++) { const u = ((fs + k * 7 + (sx > 0 ? 3 : 0)) % 14) / 14; out.push(<Part key={`tc${sx}${k}`} p={tearTex()} x={turnX + sx * 0.085} y={-0.18 - 0.12 * u} z={0.009} sx={0.8} sy={0.8} op={1 - u * 0.6} />); }
  }
  // emanata on pops / yells (3 f), at the switch and on explicit frames
  const tk: number[] = [...(fx.ticks ?? [])]; if (fx.tickPop) tk.push(f - fs);
  for (const t0 of tk) { const d = f - t0; if (d >= 0 && d < 4) for (const sx of [-1, 1]) out.push(<Part key={`tk${t0}${sx}`} p={tickTex()} x={sx * rx * 1.1} y={ry * 0.75} z={0.01} rot={-sx * 0.7} sx={1 + 0.1 * d} sy={1 + 0.1 * d} />); }
  // anger vein pulsing at the temple
  if (fx.vein && fs >= 6) { const pl = 1 + 0.14 * Math.pow(pos(Math.sin((fs - 6) * 0.8)), 2); out.push(<Part key="vein" p={veinTex()} x={rx * 0.66 + turnX * 0.4} y={ry * 0.32} z={0.0095} sx={pl} sy={pl} />); }
  return <>{out}</>;
}

export const Character: React.FC<{c: PersonP; f: number; cam: THREE.Vector3; vel?: THREE.Vector3 | null}> = ({c, f, cam, vel}) => {
  const L = LOOKS[c.who], S = L.scale ?? 1, hk = L.headK ?? 1, big = !!L.bigArms, rolled = !!L.rolled, hs = handStyle(c);
  const yaw = Math.atan2(cam.x - c.p[0], cam.z - c.p[2]);
  let view: View = c.view && c.view !== 'auto' ? c.view : 'front', dir = c.dir ?? 1;
  const sp = vel ? Math.hypot(vel.x, vel.z) : 0;
  if (vel && sp > 0.0015) {
    const vx = (vel.x * Math.cos(yaw) - vel.z * Math.sin(yaw)) / sp, vz = (vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw)) / sp;
    if (!c.view || c.view === 'auto') view = Math.abs(vx) > 0.6 ? 'side' : vz >= 0 ? 'front' : 'back';
    if (c.dir === undefined) dir = vx >= 0 ? 1 : -1;
  }
  if (view !== 'side' && c.dir === undefined) dir = 1;
  const p = computePose(c, f, view, dir, cam);
  const GO = -Math.round(Math.hypot(cam.x - c.p[0], cam.y - 1, cam.z - c.p[2]) * 200); RO.n = 0; RO.g = GO;
  const s = c.seed ?? (c.who.length * 1.37 + c.p[0] * 3.1 + c.p[2] * 1.7);
  const fs = faceState(c, f, s), fx = fxOf(c, fs), fxAge = Math.min(fs.ef, 9999);
  const side = view === 'side', back = view === 'back', sg = side ? 1 : -1, Z = ZT[view];
  // ---- textures (cached)
  const XR = !!fx.xray;
  const thigh = XR ? xrayLimb(SK.T, 0.034, 0.03) : limbTex('leg', SK.T), shin = XR ? xrayLimb(SK.S, 0.03, 0.025) : limbTex('shin', SK.S), foot = XR ? xrayHand(0.03) : footTex(side ? 'side' : 'front', L.shoe ?? '#2a1d1a', L.outfit === 'dress' || L.outfit === 'gown');
  const slv = c.sleeve ? (typeof c.sleeve === 'string' ? c.sleeve : (L as any).main ?? '#f2eee4') : '';
  const ua = XR ? xrayLimb(SK.UA, 0.03, 0.026) as any : slv ? limbTex('sleeveU', SK.UA, slv) : L.armCol ? limbTex('sleeveU', SK.UA, L.armCol) : rolled ? limbTex('sleeveU', SK.UA, L.main) : limbTex(big ? 'bigU' : 'arm', SK.UA, FACE),
    fa = XR ? xrayLimb(SK.FA, 0.026, 0.022) as any : slv ? limbTex('sleeveF', SK.FA, slv, '') : L.armCol ? limbTex('sleeveF', SK.FA, L.armCol, '') : rolled ? limbTex('sleeveF', SK.FA, '#3a2a2c', L.main) : limbTex(big ? 'bigF' : 'fore', SK.FA, FACE);
  const ex = EXPR[p.expr], eo = (p as any).eyeO as EyeK | undefined;
  const eyeK: EyeK = fs.eye ?? eo ?? (p.blink && ex.e !== 'closed' && ex.e !== 'happy' ? 'blink' : ex.e);
  // skin (flood rises over 8 f from the closed-eye frame of the switch, wave keeps moving)
  const sk: Skin = {};
  if (fx.flood) { const age = fx.floodAt !== undefined ? f - fx.floodAt : fxAge - 1; if (age >= 0) { sk.flood = fx.flood; sk.lvl = Math.round(cl(age / 8) * 12) / 12; sk.ph = Math.floor(f / 3) % 4; sk.dark = fx.dark; } }
  if (fx.pale) sk.pale = true; if (fx.green) sk.green = true; if (fx.soot) sk.soot = true; if (fx.spikes) sk.spikes = true;
  // ---- ground solve: the lower foot stays on the floor
  const drop = (l: Leg) => SK.T * (1 - l[3]) * Math.cos(l[0]) + SK.S * Math.cos(l[0] + l[1]) + SK.FH;
  const hipY = Math.max(drop(p.lL), drop(p.lR)) + p.y;
  const torsoRot = -p.lean + p.tilt;
  const leg = (l: Leg, s2: number, x: number, z: number, far: boolean) => (
    <group renderOrder={GO} position={[x, 0, z]} rotation={[0, 0, s2 * l[0]]}>
      <IF t={thigh} sy={1 - l[3]} far={far} />
      <group renderOrder={GO} position={[0, -SK.T * (1 - l[3]), 0]} rotation={[0, 0, s2 * l[1]]}>
        <IF t={shin} far={far} />
        <group renderOrder={GO} position={[0, -SK.S, 0]} rotation={[0, 0, -s2 * (l[0] + l[1]) + s2 * l[2]]}><IF t={foot} far={far} z={0.0002} /></group>
      </group>
    </group>);
  const propOn = !!c.prop && (c.propFrom === undefined || f >= c.propFrom) && (c.propUntil === undefined || f < c.propUntil);
  const arm = (a: Arm, s2: number, x: number, z: number, far: boolean, st: number, hand: HandK, basket: boolean, isR: boolean) => {
    const gl = c.glove ?? L.glove, ht = XR ? xrayHand(handR(hs)) : gl ? handTex(hand, 'glove', gl) : handTex(hand, hs, FACE), comp = -(torsoRot + s2 * (a[0] + a[1] + a[2]));
    const hasProp = propOn && ((c.propHand ?? 'R') === 'R') === isR;
    return (
      <group renderOrder={GO} position={[x, SK.SY * p.tsy + p.sh, z]} rotation={[0, 0, s2 * a[0]]}>
        <IF t={ua} sy={st} far={far} />
        <group renderOrder={GO} position={[0, -SK.UA * st, 0]} rotation={[0, 0, s2 * a[1]]}>
          <IF t={fa} sy={st} far={far} />
          <group renderOrder={GO} position={[0, -SK.FA * st, 0]} rotation={[0, 0, s2 * a[2]]}>
            {hasProp && PROP_UPRIGHT[c.prop!] && <group renderOrder={GO} position={hand === 'pinch' ? [pinchTip(handR(hs))[0], -pinchTip(handR(hs))[1], 0.0006] : [0, 0, 0]} rotation={[0, 0, comp - p.rz]}><Part p={propTex(c.prop!)} y={hand === 'pinch' ? -0.03 : 0} z={0.0003} far={far} /></group>}
            {hasProp && !PROP_UPRIGHT[c.prop!] && <Part p={propTex(c.prop!)} z={0.0001} far={far} />}
            <IF t={ht} far={far} z={0.0004} />
            {basket && <group renderOrder={GO} rotation={[0, 0, comp + p.swing]}><Part p={basketTex()} z={-0.0012} far={far} /></group>}
          </group>
        </group>
      </group>);
  };
  const shx = side ? [-0.025, 0.02] : [-SK.SX, SK.SX], hipx = side ? [-0.012, 0.012] : [-SK.HX, SK.HX];
  const turn = side ? 1.15 : p.turn, rx = SK.RX * hk, ry = SK.RY * hk;
  const hat = hatTex(c.who, view, c.hat !== undefined || c.plume !== undefined ? {hat: c.hat, plume: c.plume} : undefined);
  const vk = (p as any).vk ?? 1;
  const blush = fx.blush ?? 0, turnX = (side ? 0.12 : 0.16) * turn * hk;
  return (
    <group renderOrder={GO} position={c.p} rotation={[0, yaw, 0]}>
      <mesh geometry={blobGeo} material={blobMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} scale={[0.27 * S * (1 + 1.6 * Math.abs(Math.sin(p.rz))), 0.15 * S, 1]} />
      <group renderOrder={GO} rotation={[-Math.PI / 2 * (c.lie ?? 0), 0, 0]} position={[0, 0.03 * (c.lie ?? 0), 0]}>
      <group renderOrder={GO} scale={[dir * S / Math.sqrt(p.sq), S * p.sq, S]}>
        <group renderOrder={GO} position={[p.ox, p.oy, 0]} rotation={[0, 0, p.rz]}>
          <group renderOrder={GO} position={[0, hipY, 0]}>
            {leg(p.lL, sg, hipx[0], Z.lL, side)}
            {leg(p.lR, 1, hipx[1], Z.lR, false)}
            <group renderOrder={GO} position={[p.x, 0, 0]} rotation={[0, 0, torsoRot]}>
              <Part p={XR ? xrayBodyTex(c.who, view) : bodyTex(c.who, view, !!p.kneel)} z={Z.body} sy={p.tsy} />
              {arm(p.aL, sg, shx[0], (p.af ?? 0) & 2 ? Z.head + 0.012 : Z.aL, side, p.stL, p.hL, false, false)}
              {arm(p.aR, 1, shx[1], (p.af ?? 0) & 1 ? Z.head + 0.014 : Z.aR, false, p.stR, p.hR, !!c.basket, true)}
              <group renderOrder={GO} position={[p.jit, SK.NECK * p.tsy + p.sh * 0.6 + p.hy, Z.head]} rotation={[0, 0, p.hd]}>
                <group renderOrder={GO} position={[0, SK.HC * hk, 0]} scale={[2 - p.hsq, p.hsq, 1]}>
                  <Part p={XR ? xrayHeadTex(c.who) : headTex(c.who, view, sk)} />
                  {/* FACES: 3/4 turn - features slide up to ~0.16 m*turn toward the look side and compress */}
                  {!back && !XR && <group renderOrder={GO} position={[turnX, p.lookY * hk, 0.002]} scale={[hk * (1 - 0.22 * Math.min(1, Math.abs(turn))), hk, 1]}>
                    <Part p={eyesTex(eyeK, p.look * 2.2)} x={p.look * 0.024} y={-0.004} z={0.001} />
                    <Part p={browsTex(ex.b)} x={p.look * 0.014} y={0.066 + p.brow} z={0.0015} />
                    <Part p={mouthTex(ex.m, p.vis, vk)} x={p.look * 0.016 + (side ? 0.012 : 0) + 0.004} y={-0.112} z={0.001} />
                    <Part p={accTex(c.who)} z={0.002} />
                    {blush > 0 && <Part p={blushTex()} y={-0.058} z={0.0006} op={blush} />}
                  </group>}
                  {hat && !XR && <Part p={hat} y={p.hat} x={(side ? 0.01 : 0) + p.hatX} z={0.006} rot={p.hatR} />}
                  {!XR && <HeadFx fx={fx} fs={fxAge} f={f} s={s} rx={rx} ry={ry} view={view} sweat={p.sweat} turnX={turnX} />}
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group></group>
  );
};

/** hand style used by the renderer (radius / colour family) */
function handStyle(c: PersonP): boolean | 'pale' | 'glove' { const L = LOOKS[c.who]; return (c.glove ?? L.glove) ? 'glove' : L.bigArms ? true : L.paleHands ? 'pale' : false; }
/** world position of a hand (default: the PINCH TIP of the right hand, i.e. exactly where `holdUp`/`holdOut` hold the
 *  drop's tail) for a person at frame f, seen from camera position `cam`. Use it to parent a 3-D kit prop to the fingers.
 *  `at`: 'pinch' (pinch tip), 'hand' (hand centre). Same view/facing logic as <Character>. */
export function handPoint(c: PersonP, f: number, cam: THREE.Vector3 | V3, side: 'R' | 'L' = 'R', at: 'pinch' | 'hand' = 'pinch', vel?: THREE.Vector3 | null): V3 {
  const C = Array.isArray(cam) ? new THREE.Vector3(...cam) : cam, L = LOOKS[c.who], S = L.scale ?? 1;
  const yaw = Math.atan2(C.x - c.p[0], C.z - c.p[2]);
  let view: View = c.view && c.view !== 'auto' ? c.view : 'front', dir = c.dir ?? 1;
  const sp = vel ? Math.hypot(vel.x, vel.z) : 0;
  if (vel && sp > 0.0015) { const vx = (vel.x * Math.cos(yaw) - vel.z * Math.sin(yaw)) / sp, vz = (vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw)) / sp;
    if (!c.view || c.view === 'auto') view = Math.abs(vx) > 0.6 ? 'side' : vz >= 0 ? 'front' : 'back'; if (c.dir === undefined) dir = vx >= 0 ? 1 : -1; }
  if (view !== 'side' && c.dir === undefined) dir = 1;
  const p = computePose(c, f, view, dir, C), sideV = view === 'side', sg = sideV ? 1 : -1;
  const rot = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const dropL = (l: Leg) => SK.T * (1 - l[3]) * Math.cos(l[0]) + SK.S * Math.cos(l[0] + l[1]) + SK.FH, hipY = Math.max(dropL(p.lL), dropL(p.lR)) + p.y, tr = -p.lean + p.tilt;
  const isR = side === 'R', s = isR ? 1 : sg, a = isR ? p.aR : p.aL, st = isR ? p.stR : p.stL, shx = sideV ? (isR ? 0.02 : -0.025) : (isR ? SK.SX : -SK.SX);
  const hand = isR ? p.hR : p.hL, T = hand === 'pinch' && at === 'pinch' ? pinchTip(handR(handStyle(c))) : [0, 0.01];
  let q: [number, number] = [p.x, hipY]; const add = (v: [number, number]) => { q = [q[0] + v[0], q[1] + v[1]]; };
  add(rot(shx, SK.SY * p.tsy + p.sh, tr)); let ang = tr + s * a[0];
  add(rot(0, -SK.UA * st, ang)); ang += s * a[1];
  add(rot(0, -SK.FA * st, ang)); ang += s * a[2];
  add(rot(s * T[0], -T[1], ang));
  q = rot(q[0], q[1], p.rz); q = [q[0] + p.ox, q[1] + p.oy];
  const sx = dir * S / Math.sqrt(p.sq), sy = S * p.sq, right: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  return [c.p[0] + right[0] * q[0] * sx, c.p[1] + q[1] * sy, c.p[2] + right[2] * q[0] * sx];
}

/** kneelHammer timing (frames): impact lands on lf = impact + n * period */
export const KNEEL_HAMMER = {period: 24, impact: 10};
/** kneeling: one knee on the ground, the other leg bent forward; hips ~0.22 m; robes pool at the ground */
function kneelPose(c: Ctx): Pose {
  const p = idle(c); p.kneel = true;
  if (c.view === 'side') { p.lL = [-0.15, -1.42, 0.5, 0]; p.lR = [1.45, -1.48, 0.05, 0]; p.lean = 0.06; }
  else { p.lL = [0.22, Math.PI * 0.9, 0, 0]; p.lR = [0.14, 0, 0, 0.92]; p.tilt = 0.03; }
  p.tsy = 0.98; p.aL = [0.25, 0.9, 0]; p.aR = [0.2, 0.3, 0]; p.hd = 0.04;
  return p;
}
