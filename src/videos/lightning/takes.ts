// LIGHTNING camera (builder): one continuous take per shot-list row (+ 'storm2barn' after the in-take whip of take 9).
// Set shots use authored POV keys (camera position + aim + lens) because the town is huge and partly below grade;
// character shots use the solver (subject + size). Keys arrive on the stressed syllable of their word.
import {key, w, type Take, type Kick, type Whip, type Flash, type Props, type Setup} from '../../engine/camera/takes_api';
import {PROPS as SP} from '../../engine/kits/stormtown/layout';
import {pathAt} from '../../engine/kits/stormtown';
import type {V3} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
import {A, PATHS, BX, SZW, WIRE_X, WIRE_Z, ROD, BARN, BY, TOWER, SPIRE, GUTTER, CHURCH, ROPE_XZ, sY, dropU, EV} from './geo';
import {P} from './stage';

/** authored camera: from -> look at, vertical lens */
const pv = (at: any, from: V3, look: V3, fov: number, o: Partial<Setup> = {}) =>
  key(at, `pos:${look.map((v) => v.toFixed(3)).join(',')},0.2`, 'MS', {shot: 'pov', from: `pos:${from.map((v) => v.toFixed(3)).join(',')}`, fov, creep: 3, ...o});
const rx = ROPE_XZ[0], rz = ROPE_XZ[1];
export const PROPS: Props = {
  ...(SP as Props),
  drop: (f: number) => [pathAt(PATHS.gutter, dropU(f / 30)).toArray() as V3, 0.07],
};
export const TAKES: Take[] = [
  {name: 'rod', fill: false, why: 'the inventor ON the barn roof hammering the rod (barn, roof, rod, town + storm behind) -> push to the rod + inventor on "rod" -> pull back to the WS barn: rod on the ridge, wire down the corner into the ground, town downhill left, on "barn"', keys: [
    pv(R.rod, [336.7, BY + 8.3, -7.6], [333.6, BY + 8.6, -12], 52, {creep: 3})]},
  {name: 'rodwide', fill: false, why: 'hard cut on "barn": WS of the barn on its hill, rod on the ridge, the town below', keys: [
    pv(1.8, [355, BY + 4.2, 5.5], [327, BY + 4.4, -9], 52, {creep: 1.5})]},
  {name: 'insult', fill: false, why: 'MS priest at the gate glaring up, barn + rod upper right -> slow push while he thrusts the crucifix at the sky on "God"', keys: [
    pv(R.insult, [303.9, BY + 1.35, 3.6], [310.4, BY + 2.9, -2.3], 62, {creep: 1}),
    pv(w('insult'), [304.2, BY + 1.4, 3.35], [310.4, BY + 3.0, -2.3], 58, {move: 'push', dur: 1.3, creep: 1})]},
  {name: 'bells', fill: false, why: 'up in the boiling clouds -> crane down + tilt onto the town on "town" -> push to the belfry on "bells"', keys: [
    pv(R.bells, [-70, 58, 40], [0, 40, -30], 60),
    pv(w('town'), [-52, 24, 6], [8, 18, -14], 52, {move: 'crane', dur: 1.5}),
    pv(w('bells'), [-16, 27.5, -9.5], [TOWER.x, 27.5, TOWER.z], 46, {move: 'push', dur: 0.8, creep: 2})]},
  {name: 'ringing', fill: false, why: 'MS ringer hauling the wet rope, neighbours nodding in the doorway -> tilt up the rope to the ceiling hole on "ringing"', keys: [
    pv(R.ringing, [5.5, 1.05, -15.2], [8.6, 1.4, -15.95], 62, {creep: 1.5}),
  ]},
  {name: 'belfry', fill: false, why: 'dissolve up to the bell swinging, FULGURA FRANGO reading left to right on "lightning" -> slow push, a far flicker behind on "away"', keys: [
    pv(9.72, [TOWER.x - 1.0, 26.75, TOWER.z + 3.3], [TOWER.x, 26.75, TOWER.z], 52, {creep: 1}),
    pv(w('away'), [TOWER.x - 0.9, 26.8, TOWER.z + 3.0], [TOWER.x, 26.85, TOWER.z], 50, {move: 'push', dur: 0.6, creep: 1})]},
  {name: 'anatomy', fill: false, why: 'WS of the whole barn corner: rod on the ridge + the wire down the wall into the ground -> closer on the rod "rod" -> the wire along the ridge "roof" -> down the corner "wire" / "wall" -> the soil slice with the wall above "dirt"', keys: [
    pv(R.anatomy, [347.5, BY + 3.0, 1.8], [334.6, BY + 4.2, -9.8], 54, {creep: 1.5}),
    pv(w('rod', {after: 11}), [341.5, BY + 8.6, -3.6], [334.2, BY + 9.0, -12], 44, {move: 'push', dur: 0.8}),
    pv(w('roof', {after: 11}), [342.2, BY + 7.2, -2.8], [BX - 0.2, BY + 6.0, BARN.z + 1.5], 46, {move: 'tilt', dur: 0.7}),
    pv(w('wire'), [342.0, BY + 4.2, -3.2], [WIRE_X, BY + 3.0, WIRE_Z], 48, {move: 'crane', dur: 0.7}),
    pv(w('wall'), [341.6, BY + 2.4, -3.6], [WIRE_X, BY + 1.3, WIRE_Z], 50, {move: 'crane', dur: 0.76}),
    pv(w('dirt'), [BX + 6.6, BY + 0.9, WIRE_Z + 0.5], [BX + 0.3, BY - 0.15, WIRE_Z], 56, {move: 'crane', dur: 0.8, creep: 1})]},
  {name: 'mock', fill: false, why: 'low wide from the yard: the barn gable with the rod on top, the inventor at the door, the priest marches in -> push to the two-shot for the line', keys: [
    pv(R.mock, [348.0, BY + 1.0, -9.8], [335.2, BY + 4.6, -11.2], 52, {creep: 1}),
    pv(16.55, [341.2, BY + 1.35, -8.6], [336.6, BY + 1.6, -10.7], 50, {move: 'push', dur: 1.1, creep: 1.5})]},
  {name: 'titters', fill: false, why: 'hard cut: the fence line tittering behind their hands', keys: [
    pv(19.35, [BX + 1.2, BY + 1.45, SZW + 9.4], [BX - 2.0, BY + 1.15, SZW + 4.6], 48, {creep: 2})]},
  {name: 'storm1', fill: false, why: 'WS from the boiling clouds -> crane down to the belfry "ring" (barn + rod on the skyline right) -> hold on the strike -> arc to the cut-open tower and crane down with the glow to the ringer "rope"', keys: [
    pv(R.storm1, [-52, 62, 4], [10, 40, -18], 58),
    pv(w('ring'), [-22, 30, -8], [TOWER.x, 30, TOWER.z], 52, {move: 'crane', dur: 1.2, creep: 1.5}),
  ]},
  {name: 'section1', fill: false, why: 'hard cut: the tower cut open, the glow running down the wet rope -> crane down with it to the ringer "rope"', keys: [
    pv(23.45, [TOWER.x + 3, 14, TOWER.z + 24], [rx, 12, rz], 50, {creep: 1}),
    pv(w('rope'), [TOWER.x + 2.0, 3.6, TOWER.z + 11], [rx - 0.1, 1.8, rz], 52, {move: 'crane', dur: 1.4, creep: 1})]},
  {name: 'louder', fill: false, why: 'the zap: MS from the west, the ringer gripping the wet rope, the glow runs down into his fists', keys: [
    pv(R.louder, [5.7, 1.3, -15.45], [8.5, 1.05, -15.85], 58, {creep: 1})]},
  {name: 'flat', fill: false, why: 'hard cut: side view at floor level - he flies back and lands flat on his back in profile, knees up, smoking', keys: [
    pv(25.75, [7.7, 0.8, -14.35], [7.6, 0.38, -17.6], 66, {creep: 1.0})]},   // from the doorway looking IN: the tower's own back wall, ladder and lantern behind him (the street view read as a painted backdrop)
  {name: 'yell', fill: false, why: 'hard cut: the ringer\'s worm\'s-eye view - the priest looming over him, red-faced, yelling "Ring louder!"', keys: [
    pv(27.28, [7.2, 0.4, -15.55], [6.5, 1.05, -14.55], 56, {creep: 2}),
    pv(w('louder'), [7.05, 0.45, -15.35], [6.5, 1.1, -14.55], 50, {move: 'push', dur: 0.6, creep: 2})]},
  {name: 'storm2', fill: false, why: 'low WS from the piazza -> tilt up to the steeple "steeple" -> push x1.2 on "fire"', keys: [
    pv(R.storm2, [-16, 22, -14], [TOWER.x, 27, TOWER.z], 58),
    pv(w('steeple'), [-16, 22, -14], [TOWER.x, 33, TOWER.z], 50, {move: 'tilt', dur: 0.8}),
    pv(w('fire'), [-10, 25, -14.5], [TOWER.x, 34, TOWER.z], 44, {move: 'push', dur: 0.7, creep: 2})]},
  {name: 'storm2barn', fill: false, why: 'whip lands on the barn: the bolt hits the rod tip, glow to the ground -> push to MS inventor in the doorway "warm"', keys: [
    pv(31.67, [BX + 9.5, BY + 1.8, SZW + 7.5], [BX - 1.5, BY + 4.6, BARN.z + 1.2], 58, {creep: 1})]},
  {name: 'warm', fill: false, why: 'hard cut: MS inventor sipping in the doorway, shrug on "warm"', keys: [
    pv(32.28, [BX + 3.4, BY + 1.05, BARN.z + 1.9], [BX + 0.6, BY + 0.8, BARN.z + 0.4], 46, {creep: 2})]},
  {name: 'laugh2', fill: false, why: 'the burnt spire still smoking in the grey morning', keys: [
    pv(R.laugh2, [-12, 15, 10], [TOWER.x, 27, TOWER.z], 44, {creep: 2})]},
  {name: 'laughers', fill: false, why: 'cut: MCU group - belly laughs, knee slaps, tears, staggered', keys: [
    pv(33.72, [-2.6, 1.35, -5.9], [0.7, 1.15, -9.6], 50, {creep: 2.5}),   // from front-left: they laugh off screen-right, uphill at the barn - not into the lens
    pv(w('harder'), [-2.0, 1.42, -6.6], [0.7, 1.25, -9.6], 47, {move: 'push', dur: 0.9, creep: 2})]},
  {name: 'cellar', fill: false, why: 'dissolve to the priest at the iron-bound cellar doors, smug "plan" -> push into the dark doorway', keys: [
    pv(35.45, [-11.9, 1.5, -10.6], [P.cellar[0], 1.25, P.cellar[2]], 50, {creep: 2})]},
  {name: 'powder', fill: false, why: 'emerges from the dark into the vault section -> crane down "basement" -> locked creep while it fills -> push into the stack "gunpowder" -> whip pull-back to the packed vault + 90 TONS "tons"', keys: [
    pv(R.powder, [0.6, -1.3, -20.9], [-1.8, -1.9, -24.2], 56, {creep: 1}),
    pv(w('basement'), [0.5, -1.25, -21.0], [-3.0, -2.2, -26.5], 62, {move: 'push', dur: 1.0, creep: 1}),
  ]},
  // time-lapse jump cuts: the vault fills between cuts, never on screen (kegs dropping in read as raining from the ceiling)
  {name: 'powder2', fill: false, why: 'jump cut "fill": a third full', keys: [pv(39.15, [0.3, -1.35, -22.2], [-3.4, -2.1, -27.0], 58, {creep: 1})]},
  {name: 'powder3', fill: false, why: 'jump cut "gunpowder": stacked high', keys: [pv(39.57, [0.6, -1.5, -22.8], [-3.8, -2.0, -27.8], 56, {creep: 1})]},
  {name: 'powder4', fill: false, why: 'jump cut: packed to the vault - 90 TONS', keys: [pv(40.3, [0.9, -0.5, -21.4], [-3.0, -0.4, -32.0], 60, {creep: 1})]},
  {name: 'storm3', fill: false, why: 'the church from above the street roofs: the bolt into the spire, the cellar fireball from the church base, smoke -> pull back + rise over the roofs "gone"', keys: [
    pv(R.storm3, [62, 30, 26], [TOWER.x - 2, 22, TOWER.z], 38, {creep: 1}),
    pv(w('gone'), [70, 75, 40], [TOWER.x - 6, 4, TOWER.z + 8], 48, {move: 'pull', dur: 1.2})]},
  {name: 'standing', fill: false, why: 'smoke over the rubble street "clears" -> truck up the street past the stunned townsfolk "roof" / "street" -> long lens: the barn standing intact in the sun, the inventor beside it "barn" -> tilt up to the rod glinting "stick"', keys: [
    pv(R.standing, [212, sY(212) + 6, 2], [270, sY(270) + 2, -2], 46),
    pv(w('clears'), [218, sY(218) + 4, 1.5], [300, BY + 3, -5], 44, {move: 'crane', dur: 0.8}),
    pv(w('roof', {after: 45}), [236, sY(236) + 3.0, 1.2], [300, BY + 3, -5], 42, {move: 'push', dur: 1.0}),
    pv(w('street', {after: 46}), [262, sY(262) + 2.3, 0.6], [300, BY + 2.4, -5], 40, {move: 'push', dur: 1.0}),
  ]},
  {name: 'barnview', fill: false, why: 'cut on "barn" (the push flew through the townsfolk): long lens on the intact barn -> tilt up to the rod glinting "stick"', keys: [
    pv(47.6, [291, BY + 1.5, 1.0], [328, BY + 4.0, -10], 26, {creep: 1}),
    pv(w('stick', {after: 47}), [291, BY + 1.5, 1.0], [ROD.x, ROD.tip - 0.6, BARN.z], 17, {move: 'tilt', dur: 0.6, creep: 1, blur: 0})]},
  {name: 'lazy', fill: false, why: 'night, rain: WS of the barn under the storm - a slow leader gropes down out of the cloud, picks the rod tip on "path", the glow runs down the wire into the dirt on "ground"', keys: [
    pv(R.lazy, [345.5, BY + 2.4, 0.5], [334.5, BY + 11.5, -12.0], 64, {creep: 1}),
    pv(w('path'), [344.0, BY + 2.6, -1.0], [334.3, BY + 8.5, -11.5], 60, {move: 'push', dur: 0.9, creep: 1})]},
  {name: 'rope', fill: false, why: 'slow replay: the bolt hits the bell (FULGURA FRANGO), the glow enters the wet rope "rope"', keys: [
    pv(R.rope, [TOWER.x + 1.7, 25.7, TOWER.z + 5.6], [TOWER.x + 1.1, 26.3, TOWER.z - 0.6], 50, {creep: 1.2})]},   // through the belfry's front arches: bell left, the wet rope off the wheel right
  {name: 'rope2', fill: false, why: 'cut: the ringer holding the wet rope; the glow slides down out of the ceiling hole "slide", straight into his hands "through" - comic zap "holding"', keys: [
    pv(53.45, [5.6, 1.0, -15.25], [8.65, 1.35, -16.0], 62, {creep: 1}),
    pv(w('holding'), [6.0, 1.05, -15.4], [8.65, 1.3, -16.0], 56, {move: 'push', dur: 0.8, creep: 1})]},
  {name: 'rodslide', fill: false, why: 'diagram: WS of the whole barn - the bolt hits the rod "rod" -> the glow runs down the wire outside the wall (MS of the corner) -> the wire held off the wall "wire" -> the soil slice with the wall above "dirt" -> pull back to the untouched barn "everything"', keys: [
    pv(R.rodslide, [347.0, BY + 3.2, 1.0], [334.4, BY + 4.6, -10], 54, {creep: 1}),
    pv(57.7, [341.4, BY + 3.2, -3.4], [WIRE_X, BY + 2.6, WIRE_Z], 50, {move: 'push', dur: 1.0}),
    pv(w('wire', {after: 58}), [340.4, BY + 2.4, -4.6], [WIRE_X, BY + 2.0, WIRE_Z], 48, {move: 'push', dur: 0.8, creep: 0.8}),
    pv(w('dirt', {after: 59}), [BX + 6.6, BY + 0.9, WIRE_Z + 0.5], [BX + 0.3, BY - 0.15, WIRE_Z], 56, {move: 'crane', dur: 0.6}),
    pv(w('everything'), [BX + 9.0, BY + 2.4, SZW + 8.0], [BARN.x + 1.8, BY + 2.4, BARN.z], 52, {move: 'pull', dur: 1.0, creep: 1})]},
  {name: 'gutter', fill: false, why: 'MS of the corner: drainpipe + glowing wire side by side -> push to frame both entry points "gutter"', keys: [
    pv(R.gutter, [BX + 3.6, BY + 2.0, SZW + 3.4], [BX - 0.1, BY + 1.7, SZW - 0.1], 52),
    pv(w('gutter'), [BX + 2.5, BY + 1.5, SZW + 2.4], [BX - 0.1, BY + 1.25, SZW - 0.1], 50, {move: 'push', dur: 0.8, creep: 2})]},
  {name: 'priest', fill: false, why: 'WS lane + barn, the priest trudges up "priest" -> push to MS two-shot "morning" -> snap push to the hands passing the rod "rod"', keys: [
    pv(R.priest, [BX + 7.4, BY + 2.1, BARN.z + 3.4], [BX + 1.3, BY + 1.35, BARN.z + 0.6], 50),
    key(w('priest', {after: 62}), 'priest', 'MS', {shot: 'pov', from: `pos:${BX + 7.6},${BY + 1.8},${BARN.z + 3.4}`, fov: 46, creep: 0, move: 'push', dur: 0.8}),
    pv(w('morning'), [BX + 4.8, BY + 1.45, BARN.z + 0.85], [BX + 1.05, BY + 1.25, BARN.z + 0.4], 48, {move: 'push', dur: 0.9}),
  ]},
  {name: 'church', fill: false, why: 'HARD CUT: mirror of take 1 - the priest on the spire top hammering the new rod onto its bracket (impact 65.50); the town roofs below and the golden sky behind', keys: [
    pv(R.church, [TOWER.x - 3.6, SPIRE.base + 2.6, TOWER.z + 9.4], [TOWER.x - 1.9, SPIRE.base + 2.4, TOWER.z + 2.6], 50, {creep: 1.2}),
  ]},
  {name: 'churchwide', fill: false, why: 'hard cut on "church": the whole belfry - cross on top, the new rod at the corner, copper wire down; the bell swings once', keys: [
    pv(65.62, [TOWER.x + 7, 22.5, TOWER.z + 18], [TOWER.x - 0.9, 31.2, TOWER.z], 50, {creep: 0.6})]},
];
export const KICKS: Kick[] = [{t: EV.boomHeard, a: 0.5, z: 0.01}, {t: EV.strike1, a: 0.35, z: 0.008}];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
void SZW; void SPIRE;
