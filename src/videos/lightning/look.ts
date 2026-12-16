// LIGHTNING look (builder): moods per camera take (the shot list), lightning / explosion FX, transitions, caption pins, keys.
import type {Tod} from '../../engine/look/look';
import {rgb, flash, explosion, type MoodKey, type FxEvent, type MoodName, type MoodState} from '../../engine/look/moods';
import {EV, EXPLO, RODTIP, WIRE_X, WIRE_Z, BY, TOWER, ROPE_XZ} from './geo';
export const TOD: [number, Tod][] = [[0, 'day']];
/** captions: lowercase, rounded heavy sans (Baloo 2, OFL, in public/fonts), white with a thin dark outline + soft shadow */
export const CAPTION_STYLE = {proper: ['god'], size: 100, stroke: 7, weight: 800, font: 'Baloo2Caps, "Arial Rounded MT Bold", sans-serif', fontUrl: 'fonts/Baloo2.ttf', shadow: 5, shadowA: 0.55};
export const INTERIOR = {shots: [] as string[], centre: [0, 0] as [number, number], pool: [0, 0, 0] as [number, number, number],
  lamp: [0, 2.3, 0] as [number, number, number], lampPt: [0, 2.25, 0] as [number, number, number], cool: [0, 2.2, 0] as [number, number, number], warm: [0, 2.7, 0] as [number, number, number]};
export const MOOD = (_f: number) => 0;
type V3 = [number, number, number];
const L: Record<string, [MoodName, Partial<MoodState>]> = {
  golden: ['golden', {fogCol: rgb('#c9c08c'), fogD: 0.0024, fogH: 0.05}],
  prestorm: ['storm', {fogD: 0.005, fogH: 0.05, rain: 0, wet: 0.15, sunCol: rgb('#ffc890'), sunI: 1.5, sunEl: 12}],
  storm: ['storm', {fogD: 0.005, fogH: 0.05}],
  diagram: ['storm', {fogD: 0.004, fogH: 0.05, sat: 0.95, rain: 0, wet: 0.1, bloomI: 0.55, bloomThr: 0.95}],
  interior: ['night-fire', {fogD: 0.003, practI: 8, stars: 0, rain: 0}],
  fire: ['night-fire', {fogD: 0.004, fogH: 0.05, rain: 0.4, wet: 0.5, sat: 0.82, exposure: 1.1, stars: 0}],
  grey: ['day', {fogD: 0.004, fogH: 0.03, sat: 0.9, wet: 0.5, fogCol: rgb('#b8b8c4'), skyMix: 0.6, skyTop: rgb('#8a90a8'), skyHor: rgb('#c8c4c4'), sunI: 1.6}],
  dawn: ['golden', {fogD: 0.004, fogH: 0.04, sunCol: rgb('#ffc9a0'), fogCol: rgb('#e8c4b0'), skyTop: rgb('#7a90d0'), skyHor: rgb('#ffd8c0')}],
  rain: ['storm', {fogD: 0.005, fogH: 0.05, rain: 0.5, sunI: 1.4, skyTop: rgb('#4a5a80'), skyHor: rgb('#a8b0c4'), fogCol: rgb('#8a94b0')}],
  morning: ['day', {fogD: 0.002, fogH: 0.05}],
};
const sunW: Record<string, number> = {golden: -61, prestorm: -61, dawn: 70, morning: 70};
const mk = (at: string | number, l: string, scene: any = {}, o: Partial<MoodState> = {}, blend = 0): MoodKey => ({at, mood: L[l][0], o: {...L[l][1], ...o}, blend, scene: {sunAzWorld: sunW[l] ?? 30, ...scene}} as MoodKey);
const lantern: V3 = [TOWER.x - 1.8, 2.3, TOWER.z + 0.8];
export const MOODS: MoodKey[] = [
  mk('rod', 'golden'), mk('rodwide', 'golden'), mk('insult', 'golden'),
  mk('bells', 'golden'), mk(5.2, 'prestorm', {}, {}, 1.6),
  mk('ringing', 'interior', {practicals: [{p: lantern, i: 3, bulb: 0.05, flicker: 0.2}]}), mk(9.85, 'storm', {}, {}, 0.3),
  mk('belfry', 'storm', {}, {rain: 0.12}),   /* under the spire roof: only a little blown rain */
  mk('anatomy', 'prestorm'), mk('mock', 'prestorm'),
  mk('storm1', 'storm'), mk('section1', 'storm'),
  mk('flat', 'interior', {practicals: [{p: lantern, i: 3, bulb: 0.05, flicker: 0.2}]}, {wet: 0}),
  mk('louder', 'interior', {practicals: [{p: lantern, i: 3, bulb: 0.05, flicker: 0.2}]}),   /* same lantern as 'ringing' so the rope keeps one colour */
  mk('storm2', 'fire', {fire: [[TOWER.x, 32, TOWER.z]]}), mk('warm', 'storm', {practicals: [{p: [335, BY + 2.4, -11], i: 4, flicker: 0.2}]}, {rain: 0, wet: 0}), mk('storm2barn', 'storm', {practicals: [{p: [335, BY + 2.4, -11], i: 4, flicker: 0.2}]}),
  mk('laugh2', 'grey'), mk('laughers', 'grey'), mk('cellar', 'grey'),
  mk('powder', 'interior', {practicals: [{p: [-3, -0.6, -29.5], i: 6, bulb: 0.06, flicker: 0.2}, {p: [-3, -0.6, -25.25], i: 6, bulb: 0.06, flicker: 0.2}, {p: [-3, -0.6, -23], i: 6, bulb: 0.06, flicker: 0.2}]}, {fogD: 0}),
  mk('powder2', 'interior', {practicals: [{p: [-3, -0.6, -29.5], i: 6, bulb: 0.06, flicker: 0.2}, {p: [-3, -0.6, -25.25], i: 6, bulb: 0.06, flicker: 0.2}, {p: [-3, -0.6, -23], i: 6, bulb: 0.06, flicker: 0.2}]}, {fogD: 0}),
  mk('powder3', 'interior', {practicals: [{p: [-3, -0.6, -29.5], i: 6, bulb: 0.06, flicker: 0.2}, {p: [-3, -0.6, -25.25], i: 6, bulb: 0.06, flicker: 0.2}, {p: [-3, -0.6, -23], i: 6, bulb: 0.06, flicker: 0.2}]}, {fogD: 0}),
  mk('powder4', 'interior', {practicals: [{p: [-3, -0.6, -29.5], i: 6, bulb: 0.06, flicker: 0.2}, {p: [-3, -0.6, -25.25], i: 6, bulb: 0.06, flicker: 0.2}, {p: [-3, -0.6, -23], i: 6, bulb: 0.06, flicker: 0.2}]}, {fogD: 0}),
  mk('storm3', 'storm', {fire: [[EXPLO[0], 6, EXPLO[2]]]}, {fogD: 0.0035, fogH: 0.05, rain: 0.45}),   // same night-storm look as storms 1+2 (the light fog read as a pale afternoon)
  mk('standing', 'dawn', {}, {fogD: 0.0008, fogAuto: 0, fogMax: 0.3, sat: 1.15}),
  mk(47.3, 'morning', {}, {fogD: 0.0008, fogAuto: 0}, 0.4),
  mk('barnview', 'morning', {}, {fogD: 0.0008, fogAuto: 0}),
  mk('lazy', 'rain'),
  mk('rope', 'storm', {}, {rain: 0.12}), mk('rope2', 'interior', {practicals: [{p: lantern, i: 3, bulb: 0.05, flicker: 0.2}]}), mk('rodslide', 'diagram', {practicals: [{p: [328.6, BY + 0.9, -10.5], i: 4, bulb: 0.04, flicker: 0}]}),
  mk('gutter', 'rain'),
  mk('priest', 'morning'), mk('church', 'golden', {}, {fogD: 0.0015}), mk('churchwide', 'golden', {}, {fogD: 0.0015}), mk('yell', 'interior', {practicals: [{p: lantern, i: 4, bulb: 0.08, flicker: 0.3}]}, {practI: 4}), mk('titters', 'prestorm'),
];
export const FX: FxEvent[] = [
  flash(EV.strike1, 1.0), flash(25.2, 1.0), flash(EV.strike2, 1.0), flash(EV.rodStrike2, 0.8), flash(EV.strike3, 0.7), flash(EV.spire3, 0.9), flash(56.45, 0.6),
  explosion(EV.boom, [EXPLO[0], 8, EXPLO[2]], 1.2),
];
export const TRANSITIONS = [
  {at: 'rodwide', kind: 'cut' as const},
  {at: 'insult', kind: 'cut' as const},
  {at: 'bells', kind: 'cut' as const},
  {at: 'ringing', kind: 'cut' as const},
  {at: 'belfry', kind: 'cut' as const},
  {at: 'anatomy', kind: 'cut' as const},
  {at: 'mock', kind: 'cut' as const},
  {at: 'storm1', kind: 'cut' as const},
  {at: 'louder', kind: 'cut' as const},
  {at: 'section1', kind: 'cut' as const},
  {at: 'flat', kind: 'cut' as const},
  {at: 'storm2', kind: 'flash' as const},
  {at: 'storm2barn', kind: 'cut' as const},
  {at: 'laugh2', kind: 'cut' as const},
  {at: 'laughers', kind: 'cut' as const},
  {at: 'cellar', kind: 'cut' as const},
  {at: 'powder', kind: 'cut' as const},
  {at: 'powder2', kind: 'cut' as const},
  {at: 'powder3', kind: 'cut' as const},
  {at: 'powder4', kind: 'cut' as const},
  {at: 'storm3', kind: 'flash' as const},
  {at: 'standing', kind: 'dip' as any, frames: 10},
  {at: 'barnview', kind: 'cut' as const},
  {at: 'lazy', kind: 'cut' as const},
  {at: 'rope', kind: 'cut' as const},
  {at: 'rope2', kind: 'cut' as const},
  {at: 'rodslide', kind: 'cut' as const},
  {at: 'gutter', kind: 'cut' as const},
  {at: 'priest', kind: 'dissolve' as const, frames: 10},
  {at: 'church', kind: 'cut' as const},
  {at: 'churchwide', kind: 'cut' as const},
  {at: 'warm', kind: 'cut' as const},
  {at: 'yell', kind: 'cut' as const},
  {at: 'titters', kind: 'cut' as const},
];
export const CAPTIONS = [
  {from: 0, to: 'rodwide', y: 0.2},
  {from: 2.393, to: 'bells', y: 0.2},
  {from: 33.72, to: 'cellar', y: 0.17},
  {from: 64.72, to: 99, y: 0.16},
  {from: 8.197, to: 'belfry', y: 0.2},
  {from: 14.5, to: 'mock', y: 0.76},
  {from: 55.0, to: 'rodslide', y: 0.76},
  {from: 58.8, to: 'gutter', y: 0.76},
];
const wireMid: V3 = [WIRE_X, BY + 2, WIRE_Z];
export const KEYS = [
  {from: 'rod', to: 'insult', at: RODTIP, r: 1.6},
  {from: 'anatomy', to: 'mock', at: wireMid, r: 2.5},
  {from: 'rope', to: 'rodslide', at: [ROPE_XZ[0], 12, ROPE_XZ[1]] as V3, r: 4},
  {from: 'rodslide', to: 'gutter', at: wireMid, r: 2.5},
  {from: 'gutter', to: 'priest', at: wireMid, r: 2.0},
];
export const FOCUS = [{from: 'lazy', to: 'rope', px: 5}];
export const LOOK_DEBUG = false;
