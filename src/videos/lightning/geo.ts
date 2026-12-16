// LIGHTNING film: shared geometry + timing (stormtown kit coords) used by stage / set / takes / look.
import type {V3} from '../../engine/core/clock';
import {ANCHORS as A, PATHS, BARN, ROD, WIRE, STAKE, GUTTER, TOWER, SPIRE, CRYPT, CHURCH, BY, slopeY, ROPE_XZ} from '../../engine/kits/stormtown';
export {A, PATHS, BARN, ROD, WIRE, STAKE, GUTTER, TOWER, SPIRE, CRYPT, CHURCH, BY, slopeY, ROPE_XZ};
export const fr = (t: number) => Math.round(t * 30);
export const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const L3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
/** east gable plane x, south wall plane z */
export const BX = BARN.x + BARN.w / 2, SZW = BARN.z + BARN.d / 2;
export const WIRE_X = WIRE[WIRE.length - 3][0], WIRE_Z = WIRE[WIRE.length - 3][2];
export const CROSS: V3 = [TOWER.x, SPIRE.crossTop, TOWER.z];
export const RODTIP: V3 = [ROD.x, ROD.tip, BARN.z];
export const EXPLO: V3 = [CHURCH.x, 0, CHURCH.zFront - 10];
// ---- event times (real s) ----
export const EV = {
  strike1: 22.86,   // bolt return stroke on the cross (take 7)
  ropeGo: 23.8, ropeHands: 24.9,
  strike2: 29.27, smoke2: 30.2, fire2: 30.95, rodStrike2: 31.82,
  strike3: 41.62, spire3: 41.9, boom: 42.8, boomHeard: 43.8,
  rodStrike4: 56.39,
};
/** the church current (rope path) head position u at real time t, storm 1 (take 7) */
export const ROPE_U_BELL = 0.356, ROPE_U_HANDS = 0.953;
export const ropeU1 = (t: number) => t < EV.strike1 ? 0 : t < EV.ropeGo ? ROPE_U_BELL * sm(EV.strike1, EV.strike1 + 0.12, t) : ROPE_U_BELL + (ROPE_U_HANDS - ROPE_U_BELL) * sm(EV.ropeGo, EV.ropeHands, t);
/** take 15 slow replay: bell -> rope (lit full length on 'slide' 54.0) -> hands 55.5 -> body -> floor 55.9 */
export const ROPE_U_HOLE = 0.90;
export const ropeU2 = (t: number) => t < 52.9 ? 0 : t < 53.1 ? ROPE_U_BELL * sm(52.9, 53.1, t) : t < 54.0 ? ROPE_U_BELL + (ROPE_U_HOLE - ROPE_U_BELL) * sm(53.1, 54.0, t) : t < 54.9 ? ROPE_U_HOLE + (ROPE_U_HANDS - ROPE_U_HOLE) * sm(54.0, 54.9, t) : ROPE_U_HANDS + (1 - ROPE_U_HANDS) * sm(54.9, 55.6, t);
/** take 16: rod path (rod -> wire -> stake). the head reaches the dirt ~59.1, roots grow 59.1-60.3 */
export const rodU = (t: number) => t < 56.39 ? 0 : t < 57.2 ? 0.22 * sm(56.39, 57.2, t) : 0.22 + 0.78 * sm(57.2, 59.1, t);
/** raindrop along the gutter path, take 14 */
export const dropU = (t: number) => t < 48.9 ? 0 : t < 50.55 ? 0.13 * sm(48.9, 50.55, t) : t < 51.2 ? 0.13 + 0.18 * sm(50.55, 51.2, t) : t < 51.45 ? 0.31 + 0.12 * sm(51.2, 51.45, t) : 0.43 + 0.57 * sm(51.45, 52.22, t);
export const sY = slopeY;
