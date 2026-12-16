// ENGINE camera/takes_api: the types a story uses to write its camera TAKES (see camera.ts for how they run).
// v5: keys ARRIVE on a word (90 % of the travel lands on the stressed syllable), shot types (macro / top / xray / pov / ots /
// follow), slow motion per take, hidden-cut entries (whip / through). The v4 K(at, sub, size, az, el, fov, o) form still works.
import type {V3, WordRef} from '../core/clock';
import {isWord} from '../core/clock';
export {w} from '../core/clock';
export type {WordRef};
export type Size = 'ECU' | 'CU' | 'MCU' | 'MS' | 'FS' | 'WS' | 'EWS';
/** framing mode of a key:
 *  normal  subject-fitted framing (characters / groups / props)
 *  macro   small object, lens 5-20 cm away, wide 70 deg, object box kept in 18-58 % of frame height, shallow DOF, slow creep
 *  top     straight-down overhead (el 90), roll 0, screen-up = the az direction
 *  xray    cut-open object seen square-on: flat 32 deg lens, deep focus, object kept above the caption band; `clip` plane exported
 *  pov     camera AT `from` (eye:who / pos:x,y,z) looking at the subject; 75 deg; `vignette` exported for the look layer
 *  ots     over `from`'s shoulder onto the subject (side = which shoulder, default keeps the take's side of the line)
 *  follow  re-solved every frame on a moving subject (falling drop, lightning on a rope, bullet); follow: 'tilt' | 'track' */
export type Shot = 'normal' | 'macro' | 'top' | 'xray' | 'pov' | 'ots' | 'follow';
/** how the camera travels INTO a key:
 *  glide (default) push / pull / arc / tilt / crane / truck in one compound move about a travelling aim point (re-aims while pushing)
 *  push, pull, arc, tilt, crane = glide (named for intent + the mix report)
 *  snap   front-loaded fast move (peak at ~0.25 of the move, smooth exponential settle, no overshoot) - snap push to an object ECU
 *  pan    tripod: the camera stays, the aim swings              whip  fast tripod swing, motion blur
 *  fly    the camera body flies through `via` waypoints (crane up to a tower, fly past a railing / through a window)
 *  legacy: 'dolly' (straight lerp), 'pullpush' (pull out mid-move, bump) */
export type Move = 'glide' | 'push' | 'pull' | 'arc' | 'tilt' | 'crane' | 'snap' | 'pan' | 'whip' | 'fly' | 'dolly' | 'pullpush';
export type Setup = {
  at: number;            // real seconds. key 0: take start. keys > 0: the move's 90 %-arrival moment (unless `lead` is given: legacy start = at - lead)
  word?: WordRef;        // set when `at` was given as w(...): the arrival is locked to word.t (stressed syllable)
  sub: string[]; size: Size;
  az: number; el: number; fov: number;   // camera direction from the subject (deg; az 0 = camera on +z looking -z; el + = above looking down), vertical fov
  shot?: Shot;
  push?: number;         // legacy: subject scale at the end of the hold (use `creep` in v5)
  arc?: number; crane?: number; fov1?: number; roll?: number; roll1?: number;
  ease?: 'io' | 'lin' | 'out' | 'in';
  settle?: [number, number];
  sx?: number; sy?: number;    // screen placement shift of the framing rect (NDC, +x right, +y up)
  pan?: boolean;         // legacy: tripod hold
  ecu?: boolean;         // intentional crop (checker exempt for the head box)
  occOK?: boolean;       // intentional overlap
  dof?: number;          // override blur at infinity (px @1080)
  track?: number;        // follow: subject smoothing half-window in frames (default 4)
  smooth?: number; why?: string;
  move?: Move; lead?: number; dur?: number; bump?: number; blur?: number;
  // ---- v5 ----
  key?: string;          // the KEY subject the caption must never cover (default: the first prop / object subject, else the first face)
  creep?: number;        // hold creep in % of frame width / s (default 3.5 normal, 1.5 macro / xray, 0 = locked). negative = slow pull
  drift?: 1 | -1;        // lateral direction of the creep (default: keeps the incoming move's direction)
  via?: V3[];            // fly: camera waypoints between the previous key and this one
  from?: string;         // pov / ots: 'eye:who', a character name, or 'pos:x,y,z'
  side?: 1 | -1;         // ots: shoulder (+1 = camera right of `from`)
  follow?: 'tilt' | 'track';   // follow: tilt = tripod re-aim (default), track = camera travels with the subject
  lead2?: number;        // follow: screen lead room in the motion direction (NDC, default 0.25)
  clip?: [V3, number];   // xray: cut plane (normal, offset) exported as cam.clip for the render layer
  vignette?: 'peephole' | 'periscope' | 'scope';   // pov: exported as cam.vignette
  peak?: number;         // snap / whip: velocity peak position (0.15-0.35, default 0.25)
  zoom?: number;         // push in on the same framing: 1.4 = subject 40 % bigger (re-aim with sx / sy / el)
  tripod?: boolean;      // the camera stays where the previous key put it and only re-aims at this subject (true pan / tilt)
};
export type At = number | WordRef;
const resolve = (at: At, o: Partial<Setup>): Partial<Setup> & {at: number} => (isWord(at) ? {...o, at: at.t, word: at} : {...o, at});
const U = (at: At, sub: string | string[], size: Size, az: number, el: number, fov: number, o: Partial<Setup> = {}): Setup =>
  ({sub: Array.isArray(sub) ? sub : [sub], size, az, el, fov, ...resolve(at, o)} as Setup);
/** legacy v4 key (same signature as a setup) - `at` may now also be a word: K(w('rod'), ...) */
export const K = U;
export {U};
/** v5 key: key(w('rod'), 'prop:rodtip', 'ECU', {shot: 'macro', move: 'snap', el: 4}).
 *  az / el default to the previous key of the take (first key: az 0, el -3 = low camera looking slightly up); fov defaults per size
 *  and shot type (wide 60 deg MS/WS, 42 CU, 70 macro, 32 xray, 75 pov). Missing values are filled when the take is built. */
export const key = (at: At, sub: string | string[], size: Size, o: Partial<Setup> & {az?: number; el?: number; fov?: number} = {}): Setup =>
  ({sub: Array.isArray(sub) ? sub : [sub], size, az: NaN, el: NaN, fov: NaN, ...resolve(at, o)} as Setup);
/** slow motion inside a take: the scene runs at `speed` for `dur` real seconds starting at `at` (smooth `ramp` in/out, default 0.2 s).
 *  anchor: the real moment where scene time == real time ('start' default; 'end'; or seconds / a word). The scene catches up at
 *  the next take (a cut), so staging after the window lags by the lost time until then. */
export type Slow = {at: At; dur: number; speed: number; ramp?: number; anchor?: 'start' | 'end' | At};
/** hidden-cut entry into a take: whip (both sides swing + blur, cut at the blur peak) or through (zoom-through: the outgoing take
 *  pushes into its key subject, the incoming continues forward out of a close position). dir for whip: L R U D */
export type Enter = {kind: 'cut' | 'whip' | 'through'; dir?: 'L' | 'R' | 'U' | 'D'; dur?: number};
/** fill (default on for v5 takes): holds longer than ~2 s get an automatic gentle push x1.22 + re-aim landing on a content word */
export type Take = {name: string; keys: Setup[]; why?: string; slow?: Slow[]; enter?: Enter; line?: [string, string]; fill?: boolean};
export type Kick = {t: number; a: number; z: number};
export type Whip = {t: number; s: number};
export type Flash = {t: number; a: number};
/** named set props the camera can frame: centre, radius or [half-width, half-height, half-depth].
 *  v5: a function of the scene frame for MOVING things (falling drop, lightning, bullet): (f) => [centre, size] */
export type PropDef = [V3, number | V3] | ((f: number) => [V3, number | V3]);
export type Props = Record<string, PropDef>;
