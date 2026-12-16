// LIGHTNING staging (builder): who stands where, acts, expressions, lip-sync and listener beats per camera take.
// Identity timeline (frame = voice s * 30). All frames below are ABSOLUTE (seq() is fed the absolute frame).
// Feet sit on the stormtown terrain: barn plateau y = 22, street slopeY(x), powder vault floor y = -3, ridge / spire heights.
import {TOTAL, shotAt, type V3} from '../../engine/core/clock';
import {PersonP, seq, sayRange, KNEEL_HAMMER, type Beat} from '../../engine/chars/rig';
import type {Expr, Who} from '../../engine/chars/charparts';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
type CartP = any;   /* carts are not used in this film */
import {WORDS_REAL} from './timeline';
import {A, BY, ROD, BARN, TOWER, SPIRE, CRYPT, BX, SZW, sY, fr, sm, cl, ROPE_XZ} from './geo';
export {TOTAL, shotAt};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number};

// ---- spoken lines (real voice timings) ----
/** electrocution x-ray strobe: skeleton on 4 frames, normal 3, between a and b */
const xrayBeat = (f: number, a: number, b: number) => f >= a && f < b && ((f - a) % 7) < 4;
export const SAY_INSULT = {words: sayRange(WORDS_REAL, 'an', 'to', {after: 3.2}), yell: true};
export const SAY_STICK = {words: sayRange(WORDS_REAL, '"You', 'bell?"', {after: 16.8}), yell: true};   // after: the first 'you'/'ring' in the script are the narrator's
export const SAY_LOUDER = {words: sayRange(WORDS_REAL, '"Ring', 'louder!"', {after: 28.0}), yell: true, gain: 1.25};

// ---- positions ----
export const P = {
  ridge: [ROD.x - 0.95, BY + BARN.ridgeH + 0.05, BARN.z] as V3,
  ridgeHammer: [ROD.x - 0.4, BY + BARN.ridgeH + 0.05, BARN.z + 0.4] as V3,   // close enough that the hammer lands on the rod's foot bracket
  // take 2: priest at the yard gate, looking up at the rod
  priestGate: [306.5, BY, 1.2] as V3,
  // take 5/6: inventor at the doorway (east gable), priest at the SE corner (wire between them)
  invDoor: [BX + 0.75, BY, BARN.z + 0.4] as V3,
  invSpade: [BX + 1.1, BY, SZW - 1.55] as V3,
  priestCorner: [BX + 1.0, BY, SZW + 0.55] as V3,
  // tower base
  ringer: A.ringerFeet, landing: [7.45, 0, -14.85] as V3,
  door: [TOWER.x - 0.4, 0, TOWER.z + TOWER.s / 2 + 0.35] as V3,
  // piazza laugh group (take 10) + cellar doors
  cellar: [A.cellarDoors[0] + 0.3, 0, A.cellarDoors[2] + 1.6] as V3,
  // vault floor
  vf: CRYPT.floor,
  // take 12 inventor in the yard looking down the street
  yardView: [341.0, BY, 4.75] as V3,
  // take 18
  invDoor18: [BX + 0.55, BY, BARN.z - 0.2] as V3,
  // take 19 priest on the rebuilt spire scaffold
  spire: [TOWER.x - TOWER.s / 2 + 1.1, SPIRE.base, TOWER.z + TOWER.s / 2 + 0.5] as V3,   // kneeling on the flat belfry cornice
};
const Q = (who: Who, p: V3, o: Partial<PersonP> = {}): PersonP => ({who, p, act: 'idle', expr: 'neutral', ...o});
const laughAt = (f: number, a: number, act: any, prev: any = 'idle') => (f >= a ? {act, lf: f - a, from: {act: prev}} : {act: prev});
const walk = (f: number, a: number, b: number, p0: V3, p1: V3): V3 => { const u = sm(a, b, f); return [p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u, p0[2] + (p1[2] - p0[2]) * u]; };
const onSlope = (x: number, z: number): V3 => [x, sY(x), z];

export function stage(f: number): Stage {
  const s = shotAt(f), P_: PersonP[] = [], push = (q: PersonP) => P_.push(q);
  const rodTop: V3 = [ROD.x, ROD.tip - 0.6, BARN.z];
  switch (s.name) {
    case 'rod': {
      // kneeling hammer on the ridge (hammer loop: blows land ~f1 and f23)
      push(Q('inventor', P.ridgeHammer, {act: 'hammer', lf: f + 6, dir: 1, expr: 'calm', prop: 'hammer', gaze: [ROD.x, ROD.base + 0.3, BARN.z], beats: [[fr(0.5), 'squint'], [fr(1.6), 'blink']] as [number, Beat][]}));
      break;
    }
    case 'insult': {
      // the priest glares up at the rod, crucifix held at his chest; on "God" he thrusts the cross up at the sky (drawn in his fist)
      push(Q('priest', P.priestGate, {...seq(f, [[0, 'holdCross', 'angry'], [fr(3.87) - 9, 'raiseCross', 'angry']]), prop: 'crucifix', propHand: 'L',
        faces: [[0, 'angry'], [fr(3.4), 'rage']], gaze: rodTop}));
      // the inventor on the ridge stops hammering and looks down at the priest (3.00)
      push(Q('inventor', P.ridge, {...seq(f, [[0, 'hammer'], [fr(3.0), 'idle', 'deadpan']]), prop: 'hammer', expr: 'calm', gaze: f >= fr(3.0) ? [P.priestGate[0], BY + 1.5, P.priestGate[2]] : [ROD.x, ROD.base, BARN.z]}));
      break;
    }
    case 'bells': {
      // piazza townsfolk look up at the sky; the washerwoman grabs her washing, the old man points
      push(Q('townE', [2.6, 0, 3.4], {...seq(f, [[0, 'lookUp', 'worried'], [fr(6.2), 'armsUp']]), gaze: [2, 30, -20]}));
      push(Q('townC', [4.4, 0, 2.0], {...seq(f, [[0, 'lookUp', 'worried'], [fr(5.7), 'pointUp', 'startled']]), gaze: [3, 30, -20]}));
      push(Q('townD', [1.0, 0, 1.6], {act: 'lookUp', expr: 'suspicious', gaze: [0, 30, -20]}));
      push(Q('townF', [3.4, 0, 4.6], {act: 'lookUp', expr: 'surprised', gaze: [0, 30, -20]}));
      break;
    }
    case 'ringing': {
      push(Q('bellringer', [8.83, 0, -15.8], {act: 'ringRope', lf: f - fr(8.2) + 8, expr: 'proud', gaze: [ROPE_XZ[0], 3.5, ROPE_XZ[1]], dir: -1}));
      break;
    }
    case 'anatomy': {
      push(Q('inventor', P.invSpade, {...seq(f, [[0, 'idle', 'calm'], [fr(14.85) - 5, 'crouch']]), gaze: [BX + 0.5, BY, SZW - 0.3], beats: [[fr(13.2), 'blink']] as [number, Beat][]}));
      break;
    }
    case 'mock': {
      // priest marches up the lane (from screen-left), stops at the corner 16.25, says the line; titters at the fence behind
      // he marches in from screen-left, plants himself in front of the inventor at the barn door, jabs a finger up at the rod on
      // "stick", then back toward the town's church on "church bell", arms folded at the end
      const pEnd: V3 = [337.05, BY, -9.85];
      const pp = walk(f, fr(15.55), fr(16.5), [340.2, BY, -6.4], pEnd), moving = f < fr(16.5);
      push(Q('priest', pp, {...seq(f, [[0, 'march', 'angry'], [fr(16.5), 'idle', 'angry'], [fr(17.48) - 6, 'pointUp', 'angry'], [fr(18.13) - 6, 'point', 'angry'], [fr(18.85), 'cross', 'rage']]),
        say: SAY_STICK, gaze: moving ? undefined : f >= fr(17.42) && f < fr(18.05) ? [ROD.x, ROD.tip, BARN.z] as V3 : [P.invDoor[0], BY + 1.5, P.invDoor[2]]}));
      push(Q('inventor', P.invDoor, {act: 'idle', expr: 'calm', gaze: [P.priestCorner[0], BY + 1.5, P.priestCorner[2]],
        beats: [[fr(17.9), 'blink'], [fr(18.3), 'squint']] as [number, Beat][], faces: [[0, 'calm'], [fr(18.3), 'unimpressed']]}));
      // LAUGH STEP 1: titters - each different (snort, giggle, the kid copies pointing, wheeze)
      const L0 = fr(19.4);
      const fence: [Who, V3, any, Expr, number][] = [['townD', [BX - 3.0, BY, SZW + 4.5], 'laugh', 'smirk', 0], ['townE', [BX - 1.9, BY, SZW + 4.9], 'laugh', 'laugh', 5],
        ['townF', [BX - 0.8, BY, SZW + 5.2], 'pointLaugh', 'grin', 2], ['townC', [BX - 4.0, BY, SZW + 4.6], 'wheeze', 'laugh', 8]];
      fence.forEach(([w, p, a, e, d], i) => push(Q(w, p, {...laughAt(f, L0 + d, a), expr: f >= L0 + d ? e : 'smug', faces: [[0, 'smug'], [L0 + d, e]], laughStyle: (i % 2) as any, gaze: [P.priestCorner[0], BY + 1.4, P.priestCorner[2]], seed: i * 2.1})));
      break;
    }
    case 'storm1': {
      push(Q('bellringer', P.ringer, {...seq(f, [[0, 'ringRope', 'worried'], [fr(24.6), 'tremble', 'startled']]), lf: f < fr(24.6) ? f - fr(20.5) : f - fr(24.6), gaze: [ROPE_XZ[0], 3.5, ROPE_XZ[1]], dir: -1,
        fx: f >= fr(24.9) ? {shake: 1} : undefined}));
      break;
    }
    case 'louder': {
      // one high three-quarter shot inside the tower base: he grips the wet rope, the glow runs down into his fists (25.21-25.45),
      // he buzzes; at 25.75 he is blasted backwards - tips over onto his back in a short arc and lands flat on "flat" (26.2),
      // bounces once and lies spread-eagle, dazed and smoking.
      // shot 1 (25.21-25.75, from the west): gripping the rope, the glow runs into his fists, he buzzes.
      // shot 2 (25.75+, side view at floor level): blasted backwards off his feet, drawn in PROFILE he tips over and lands flat on
      // his back on "flat" (~26.2) - knees up, hat flying - the classic 2D pratfall; then lies dazed, smoking.
      const T0 = fr(25.75), R0: V3 = [8.83, 0, -15.8], R1: V3 = [7.75, 0, -15.8];
      if (f < T0) push(Q('bellringer', R0, {act: 'gripRope' as any, expr: f < fr(25.45) ? 'worried' : 'zapped', gaze: 'cam', dir: -1, fx: f >= fr(25.45) ? {shake: 1.5, spikes: true, xray: xrayBeat(f, fr(25.45), fr(25.75))} : undefined}));   // nothing happens to him until the glow reaches his fists (25.45)
      else {
        const F0 = fr(25.86), xz = walk(f, T0, F0 + 10, [8.75, 0, -17.1], [8.15, 0, -17.2]), ua = cl((f - T0) / (F0 + 10 - T0)); xz[1] = 0.32 * Math.sin(Math.PI * ua);   // thrown: a real arc
        push(Q('bellringer', xz, {act: 'flat', lf: Math.max(0, f - F0), view: 'side', dir: 1, expr: f < F0 + 10 ? 'zapped' : 'zappedDazed',
          fx: {soot: true, smoke: f >= F0 + 10, spikes: true}, blinks: 'none'}));
      }
      if (f >= fr(27.28)) push(Q('priest', [6.45, 0, -14.55], {...seq(f, [[0, 'idle', 'rage'], [fr(27.6), 'idle', 'furyRed'], [fr(28.13) - 5, 'fistShake', 'furyRed']]),
        faces: [[0, 'rage'], [fr(27.6), 'furyRed']], say: SAY_LOUDER, fx: {flood: '#d4403a', floodAt: fr(27.6)}, gaze: [P.landing[0], 0.4, P.landing[2]]}));
      break;
    }
    case 'storm2': {
      // townsfolk with buckets run across the piazza toward the burning steeple; at the barn the inventor sits in the doorway, sips, shrugs
      [0, 1, 2].forEach((i) => { const a = fr(30.0) + i * 9, x0 = -6 + i * 1.3, p = walk(f, a, a + 70, [x0, 0, 6 + i * 0.8], [x0 + 9, 0, -9 + i * 0.6]);
        push(Q((['townB', 'townD', 'townE'] as Who[])[i], p, {act: 'walk', pace: 1.6, expr: 'scared', prop: 'bucket', seed: i * 3})); });
      push(Q('inventor', [BX + 0.6, BY, BARN.z + 0.4] as V3, {...seq(f, [[0, 'idle', 'calm'], [fr(32.52) - 5, 'shrug', 'calm']]), sit: true, prop: 'cup', gaze: 'cam', beats: [[fr(32.1), 'blink']] as [number, Beat][]}));
      break;
    }
    case 'laugh2': {
      // LAUGH STEP 2: belly laughs - heads back, tears, knee slaps; they point uphill (screen-right) at the barn
      const L0 = fr(33.72);
      // each laughs differently and starts at a different moment; only the one in front cries with laughter
      const crowd: [Who, V3, any, Expr, number][] = [['townD', [0.45, 0, -10.0], 'bellyLaugh', 'cryLaugh', 0], ['townB', [1.4, 0, -9.75], 'kneeSlap', 'laugh', 6],
        ['townE', [-0.5, 0, -9.75], 'bellyLaugh', 'cackle', 11], ['townF', [1.0, 0, -9.0], 'pointLaugh', 'laugh', 4], ['townC', [-0.1, 0, -8.95], 'wheeze', 'cackle', 15]];
      if (f < fr(35.4)) crowd.forEach(([w, p, a, e, d], i) => push(Q(w, p, {...laughAt(f, L0 + d, a), faces: [[0, 'smug'], [L0 + d, e]], laughStyle: ([2, 3, 0, 1, 1] as const)[i], gaze: [60, 8, -5], seed: i * 1.7})));
      push(Q('priest', P.cellar, {...seq(f, [[0, 'cross', 'smug'], [fr(35.6), 'cross', 'smugSide'], [fr(35.8) - 5, 'point', 'scheming']]), gaze: [P.cellar[0] + 1.5, 0.4, P.cellar[2] - 1.6], faces: [[0, 'smug'], [fr(35.6), 'smugSide'], [fr(35.85), 'scheming']]}));
      break;
    }
    case 'powder': {
      const v = P.vf, L0 = fr(38.7);
      push(Q('priest', [-1.6, v, -23.2], {...seq(f, [[0, 'present', 'scheming'], [fr(37.5) - 5, 'holdOut', 'smug'], [fr(38.9), 'cross', 'smug']]), faces: [[0, 'scheming'], [fr(37.5), 'smug']], gaze: [-3, v + 1.2, -27], dir: -1}));
      // carriers bring kegs (time-lapse), then hysteria: one sits on a keg crying with laughter, one rolls on the floor
      // carriers walk the kegs in from the stairs (laughing as they go), set them down, then hysteria
      const carry = (w: Who, a: number, b: number, end: V3, act: any, e: Expr, st: number, seed: number) => {
        if (f < fr(a)) return;
        const p = walk(f, fr(a), fr(b), [-0.56, v, -26.24], end)   /* from the stairs, well behind the priest (z -23.2) */, moving = f >= fr(a) && f < fr(b);
        push(Q(w, p, {act: moving ? 'carryKeg' as any : 'idle' as any, pace: 1.1, expr: 'calm' as Expr, prop: 'keg' as const, propUntil: fr(b) - 2, faces: [[0, 'calm'], [fr(b) + 4, 'smug']],
          beats: [[fr(b) + 8 + st, 'nod']] as [number, Beat][], gaze: [-1.6, v + 1.4, -23.2] as V3, seed}));   // carry, set the keg down, a proud nod to the priest - nobody laughs in the vault
      };
      carry('townB', 36.6, 37.9, [-1.61, v, -25.48], 'bellyLaugh', 'cryLaugh', 0, 2);
      carry('townD', 37.2, 38.5, [-2.09, v, -26.98], 'wheeze', 'cackle', 6, 5);
      carry('townE', 37.8, 39.0, [-1.0, v, -27.4], 'kneeSlap', 'laugh', 3, 7);
      break;
    }
    case 'storm3': {
      push(Q('inventor', P.yardView, {...seq(f, [[0, 'idle', 'calm'], [fr(42.85), 'idle', 'startled'], [fr(43.85) - 3, 'recoil', 'paleShock']]), view: f >= fr(43.85) ? 'side' : 'back', dir: -1, gaze: [0, 10, -20]}));
      break;
    }
    case 'standing': {
      // sooty townsfolk in the rubble, jaws dropped; heads turn uphill together at 47.45
      const T = fr(47.45), up: V3 = [BARN.x, BY + 4, BARN.z];
      const g: [Who, number, number][] = [['townB', 281, 2.3], ['townE', 283.6, -1.6], ['townD', 286.3, 1.0], ['townF', 284.2, 0.2], ['townC', 279.5, -0.4]];
      g.forEach(([w, x, z], i) => push(Q(w, onSlope(x, z), {act: 'idle', expr: 'jawDrop', faces: [[0, 'jawDrop'], [T + 6, 'paleShock']], gaze: f < T ? 'cam' : up, fx: {soot: true}, seed: i * 1.3, blinks: 'none'})));
      push(Q('inventor', [BARN.x - BARN.w / 2 - 0.8, BY, SZW + 1.2], {act: 'idle', expr: 'paleShock', gaze: [200, 18, 0]}));
      break;
    }
    case 'rope': {
      // rope2 (53.45+): seen from the west, he stands just behind the rope so it runs down through his raised fists; when the glow
      // reaches his hands (54.9) he freezes mid-pull, buzzing, hair standing up
      const zap = f >= fr(54.9), r2 = f >= fr(53.45), pos: V3 = r2 ? [8.83, 0, -15.8] : P.ringer;
      push(Q('bellringer', pos, {act: r2 ? 'gripRope' as any : 'ringRope', lf: f, expr: zap ? 'zapped' : 'worried', gaze: r2 ? 'cam' : [ROPE_XZ[0], 3.5, ROPE_XZ[1]], dir: -1, fx: zap ? {shake: 1.5, spikes: f >= fr(55.2), xray: xrayBeat(f, fr(54.9), fr(55.8))} : undefined}));
      break;
    }
    case 'rodslide': {
      push(Q('inventor', A.barnInside, {act: 'idle', expr: 'calm', sit: true, gaze: [A.barnInside[0] + 0.5, BY + 0.6, A.barnInside[2] + 0.4], beats: [[fr(59.6), 'blink']] as [number, Beat][]}));
      break;
    }
    case 'gutter': break;
    case 'priest': {
      // the priest, singed, trudges up, stops at the door 62.20, sheepish; the inventor hands him a new rod (64.60)
      const pp = walk(f, fr(61.6), fr(62.2), [BX + 5.5, BY, SZW + 4.5], [BX + 1.3, BY, BARN.z + 0.85]), moving = f < fr(62.2);
      push(Q('priest', pp, {...seq(f, [[0, 'tiredWalk', 'sheepish'], [fr(62.2), 'idle', 'nervousGrin'], [fr(63.85), 'bow', 'sheepish'], [fr(64.5), 'handOut', 'nervousGrin']]),
        faces: [[0, 'sheepish'], [fr(62.3), 'nervousGrin'], [fr(63.85), 'sheepish'], [fr(64.5), 'nervousGrin']], gaze: moving ? undefined : [P.invDoor18[0], BY + 1.5, P.invDoor18[2]],
        }));
      push(Q('inventor', P.invDoor18, {...seq(f, [[0, 'idle', 'calm'], [fr(64.6) - 6, 'holdOut', 'calm']]), prop: 'rod', gaze: [BX + 1.55, BY + 1.5, BARN.z + 1.0], beats: [[fr(63.3), 'blink']] as [number, Beat][]}));
      break;
    }
    case 'church': {
      push(Q('priest', P.spire, {act: 'kneelHammer' as any, lf: f - (1950 - KNEEL_HAMMER.impact), expr: 'sheepish', prop: 'hammer', view: 'side', dir: -1, gaze: [TOWER.x - TOWER.s / 2 + 0.45, SPIRE.base + 0.3, TOWER.z + TOWER.s / 2 + 0.45]}));
      break;
    }
  }
  return {people: P_, carts: [], extra: [], cars: [], meters: [], things: {} as Things, clock: 9, nStoryCars: 0};
}
