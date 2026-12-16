// LOOK moods: per-shot light + grade presets, animatable over time, plus global light events (lightning flash, explosion).
// Pure data + math (no React, no '@story' import) so videos can import the helpers from their look.ts.
// See LOOK-API.md for how a video declares MOODS / FX / TRANSITIONS / CAPTIONS / FOCUS / KEYS.
import * as THREE from 'three';

export type RGB = [number, number, number];
export type V3 = [number, number, number];
export type MoodName = 'day' | 'golden' | 'storm' | 'night-fire' | 'interior-palace' | 'explosion';

/** every numeric look parameter (lerpable). Colours are linear RGB multipliers. */
export type MoodState = {
  // key sun (directional, shadows). Az is RELATIVE: 0 = straight behind the subject (backlight), 90 = side light, 180 = from the camera.
  sunCol: RGB; sunI: number; sunEl: number; sunAz: number;
  // fill + ambient (blue-violet, never white)
  fillSky: RGB; fillGround: RGB; fillI: number; ambCol: RGB; ambI: number;
  // second directional: moon / cold rim / back light, from the camera-opposite high side (no shadows)
  moonCol: RGB; moonI: number;
  // post: screen-space rim on sets (storm cold rim)
  rimCol: RGB; rimI: number;
  // height fog
  fogCol: RGB; fogD: number; fogH: number;
  // sky recolour (0 = painted kit sky untouched) + sun disc / glow, stars, storm clouds
  skyTop: RGB; skyHor: RGB; skyMix: number; sunDisc: number; stars: number; clouds: number;
  // grade (after ACES): exposure (pre), lift/gamma/gain, saturation, vibrance, contrast
  exposure: number; lift: RGB; gamma: RGB; gain: RGB; sat: number; vib: number; contrast: number;
  bloomI: number; bloomThr: number; vignette: number; grain: number;
  // characters: light tint (bodies take it fully, faces only 20 %: faces stay white)
  charTint: RGB;
  // weather + atmosphere
  rain: number; wet: number; rays: number; shafts: number; shaftCol: RGB; dust: number;
  // practicals (candles, lamps, chandeliers from SceneLights) and fire
  practCol: RGB; practI: number; fireCol: RGB; fireI: number;
  // set ink + AO
  ink: number; ao: number; aoCol: RGB;
  // warm/cool tint of the whole frame (explosion glow etc.), applied before tonemap
  tint: RGB;
  // display-space multiplier on shadows/mids (L<0.6), e.g. night pushes magenta toward ultramarine
  shTint: RGB;
  // fog limits: max fog mix; fogAuto 1 = density scales down for far-focus shots (x clamp(25 m / focus, 0.1, 1)), 0 = use fogD as is
  fogMax: number; fogAuto: number;
  // multiplier on fill + ambient + moon/rim light: interiors inside an exterior mood (glassworks at night) use ~0.2-0.4
  fillScale: number;
  // 1 = off; <1 compresses the saturation of strongly saturated red-orange pixels (big warm planes in golden light)
  warmSat: number;
};

const hex = (h: string): RGB => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };   // sRGB hex -> linear
export const rgb = hex;

const BASE: MoodState = {
  sunCol: hex('#ffe2b8'), sunI: 3.0, sunEl: 32, sunAz: 50,
  fillSky: hex('#6b7fe0'), fillGround: hex('#a0614a'), fillI: 2.4, ambCol: hex('#b8b0e0'), ambI: 0.3,
  moonCol: hex('#9fb0ff'), moonI: 0.0,
  rimCol: hex('#bcd2ff'), rimI: 0,
  fogCol: hex('#c9d4ef'), fogD: 0.012, fogH: 0.12,
  skyTop: hex('#3f63d0'), skyHor: hex('#d9e0f0'), skyMix: 0, sunDisc: 0, stars: 0, clouds: 0,
  exposure: 1.05, lift: [0.030, 0.012, 0.035], gamma: [1.0, 0.98, 1.02], gain: [1.02, 0.99, 0.95], sat: 1.2, vib: 0.25, contrast: 1.1,
  bloomI: 0.9, bloomThr: 0.85, vignette: 0.25, grain: 0.012,
  charTint: hex('#fff4e6'),
  rain: 0, wet: 0, rays: 0, shafts: 0, shaftCol: hex('#ffd9a0'), dust: 0,
  practCol: hex('#ffb35c'), practI: 0, fireCol: hex('#ff8a2a'), fireI: 0,
  ink: 1, ao: 1.2, aoCol: hex('#2a1b3d'),
  tint: [1, 1, 1], shTint: [1, 1, 1], fogMax: 0.85, fogAuto: 1, fillScale: 1, warmSat: 1,
};
const M = (o: Partial<MoodState>): MoodState => ({...BASE, ...o});

/** the presets */
export const MOODS_LIB: Record<MoodName, MoodState> = {
  day: M({}),
  golden: M({
    // warm key / cool counter: low warm sun, saturated blue-violet fill + cool shadows + blue-violet upper sky
    sunCol: hex('#ffc27a'), sunI: 3.4, sunEl: 18, sunAz: 35,
    fillSky: hex('#5468e0'), fillGround: hex('#8a5a6a'), fillI: 1.9, ambCol: hex('#7f80d8'), ambI: 0.3,
    moonCol: hex('#8fa0ff'), moonI: 0.35,
    fogCol: hex('#c9c08c'), fogD: 0.008, fogH: 0.1,   // soft warm haze that keeps distant greens/blues (not peach)
    skyTop: hex('#3c4cb8'), skyHor: hex('#ffbe84'), skyMix: 0.6, sunDisc: 1, rays: 0.9,
    lift: [0.016, 0.01, 0.04], gain: [1.05, 0.98, 0.9], sat: 1.1, vib: 0.2, exposure: 1.02, contrast: 1.14, bloomI: 1.0,
    shTint: [0.86, 0.93, 1.14], warmSat: 0.78,
    charTint: hex('#ffd9a8'), vignette: 0.28,
  }),
  storm: M({
    sunCol: hex('#a8c0d8'), sunI: 0.9, sunEl: 55, sunAz: 120,
    fillSky: hex('#3a6a9a'), fillGround: hex('#1e2a3a'), fillI: 1.7, ambCol: hex('#4a6a8a'), ambI: 0.3,
    moonCol: hex('#9ad0ff'), moonI: 1.1,
    rimCol: hex('#8ad8ff'), rimI: 0.45,
    fogCol: hex('#2c4a62'), fogD: 0.035, fogH: 0.06,
    skyTop: hex('#0e1c30'), skyHor: hex('#3a5a72'), skyMix: 1, clouds: 1,
    exposure: 1.05, lift: [0.028, 0.04, 0.055], gamma: [1.02, 1.0, 0.98], gain: [0.96, 1.0, 1.04], sat: 1.12, vib: 0.2, contrast: 1.12,
    bloomI: 1.1, bloomThr: 0.9, vignette: 0.42,
    charTint: hex('#b8d0f0'), rain: 1, wet: 1, ao: 1.3, aoCol: hex('#142030'),
  }),
  'night-fire': M({
    sunCol: hex('#7f8cff'), sunI: 0.75, sunEl: 40, sunAz: 140,   // moon = shadow caster, blue
    fillSky: hex('#2a4ae6'), fillGround: hex('#161c48'), fillI: 2.2, ambCol: hex('#3a3a90'), ambI: 0.35,
    moonCol: hex('#6f80ff'), moonI: 0.6,
    fogCol: hex('#2a3590'), fogD: 0.03, fogH: 0.08,
    skyTop: hex('#0a1250'), skyHor: hex('#3848b0'), skyMix: 1, stars: 1,
    exposure: 1.1, lift: [0.008, 0.016, 0.065], gamma: [0.98, 1.0, 1.04], gain: [0.97, 0.99, 1.05], sat: 1.15, contrast: 1.08,
    bloomI: 1.4, bloomThr: 0.85, vignette: 0.45,
    shTint: [0.8, 0.94, 1.12], charTint: hex('#b8c4ff'), fireI: 9, fireCol: hex('#ff8a2a'), practI: 5, wet: 0.35, ao: 1.3, aoCol: hex('#1a1640'),
  }),
  'interior-palace': M({
    sunCol: hex('#ffd29a'), sunI: 2.4, sunEl: 30, sunAz: 100,   // through the windows
    fillSky: hex('#7a6ac8'), fillGround: hex('#8a4a30'), fillI: 1.8, ambCol: hex('#a07a70'), ambI: 0.35,
    moonCol: hex('#ffcf8a'), moonI: 0.0,
    fogCol: hex('#e8b880'), fogD: 0.012, fogH: 0.0,
    exposure: 1.05, lift: [0.022, 0.01, 0.024], gain: [1.05, 0.98, 0.9], sat: 1.18, contrast: 1.15,
    bloomI: 1.2, bloomThr: 0.85, vignette: 0.45,
    charTint: hex('#ffdcae'), shafts: 1, shaftCol: hex('#ffd49a'), dust: 1, practI: 4, practCol: hex('#ffb35c'), ao: 1.4,
  }),
  explosion: M({
    sunCol: hex('#ffa060'), sunI: 2.2, sunEl: 20, sunAz: 30,
    fillSky: hex('#7a4a8a'), fillGround: hex('#7a3020'), fillI: 2.2, ambCol: hex('#a05a40'), ambI: 0.35,
    fogCol: hex('#d07a4a'), fogD: 0.03, fogH: 0.05,
    skyTop: hex('#4a2a4a'), skyHor: hex('#ff9a5a'), skyMix: 0.85, clouds: 0.5,
    exposure: 0.95, gain: [1.04, 0.98, 0.9], sat: 1.12, contrast: 1.18, bloomI: 1.2, vignette: 0.38,
    charTint: hex('#ffd2a8'), fireI: 6, tint: [1.02, 1.0, 0.98],
  }),
};
const ARR_KEYS = Object.keys(BASE).filter((k) => Array.isArray((BASE as any)[k]));
export function lerpMood(a: MoodState, b: MoodState, t: number): MoodState {
  if (t <= 0) return a; if (t >= 1) return b;
  const o: any = {};
  for (const k of Object.keys(a)) { const x = (a as any)[k], y = (b as any)[k];
    o[k] = ARR_KEYS.includes(k) ? (x as number[]).map((v, i) => v + (y[i] - v) * t) : x + (y - x) * t; }
  return o;
}

// ---------------------------------------------------------------------------------------------
// Scene lights a mood key can carry (positions are world metres; switched, not lerped)
// ---------------------------------------------------------------------------------------------
export type Practical = {p: V3; col?: string; i?: number; flicker?: number; bulb?: number; dist?: number};
export type Window = {p: V3; w: number; h: number; ry: number; len?: number};   // ry: yaw of the window normal pointing INTO the room
export type SceneLights = {
  practicals?: Practical[];   // up to 4 point lights (candles, lamps, chandeliers); bulb = emissive sphere radius (m)
  windows?: Window[];         // volumetric light shafts from these openings, along the sun direction
  fire?: V3[];                // fire light key(s): flickering orange point light(s) (+ glow sprite)
  sunAzWorld?: number;        // absolute sun azimuth (deg, camera az convention) instead of the camera-relative one
  dustAt?: V3;                // centre of the dust-mote volume (default: camera focus point)
};
/** one key of the mood timeline. at = real seconds, or a take/shot name (= its cut). blend = seconds to cross-blend from the previous key. */
export type MoodKey = {at: number | string; mood: MoodName; o?: Partial<MoodState>; blend?: number; scene?: SceneLights};

// ---------------------------------------------------------------------------------------------
// Global light events
// ---------------------------------------------------------------------------------------------
export type FxEvent =
  | {kind: 'lightning'; t: number; a: number; col: RGB; dir?: V3}
  | {kind: 'explosion'; t: number; a: number; at: V3; col: RGB; dur: number};
/** lightning strike: lights the whole scene 2–4 frames, sharp white-blue, then decays (with a faint re-strike) */
export const flash = (t: number, intensity = 1, colour = '#dfe8ff', dir?: V3): FxEvent => ({kind: 'lightning', t, a: intensity, col: hex(colour), dir});
/** explosion: scene-wide orange flash from `at` with falloff, decays over `dur` s (default 1.2) */
export const explosion = (t: number, at: V3, intensity = 1, colour = '#ff9a40', dur = 1.2): FxEvent => ({kind: 'explosion', t, a: intensity, at, col: hex(colour), dur});

const LIGHTNING_ENV = [1, 0.5, 0.85, 0.3, 0.12, 0.05];   // per frame from the strike: strike, dip, re-strike, decay
export type FxState = {light: number; lightCol: RGB; lightDir: V3; boom: number; boomAt: V3 | null; boomCol: RGB};
export function fxAt(list: FxEvent[], rt: number): FxState {
  const o: FxState = {light: 0, lightCol: [1, 1, 1], lightDir: [0.3, 1, 0.4], boom: 0, boomAt: null, boomCol: [1, 0.6, 0.25]};
  for (const e of list) {
    const d = Math.floor((rt - e.t) * 30 + 1e-6);
    if (e.kind === 'lightning') { if (d < 0 || d >= LIGHTNING_ENV.length) continue; const v = e.a * LIGHTNING_ENV[d]; if (v > o.light) { o.light = v; o.lightCol = e.col; if (e.dir) o.lightDir = e.dir; } }
    else { const u = (rt - e.t); if (u < 0 || u > e.dur) continue; const v = e.a * (u < 2 / 30 ? (u * 30 + 1) / 3 : Math.exp(-(u - 2 / 30) / (e.dur * 0.28)));
      if (v > o.boom) { o.boom = v; o.boomAt = e.at; o.boomCol = e.col; } }
  }
  return o;
}

/** deterministic flicker 0.75..1.15 */
export const flicker = (t: number, seed: number) => 0.92 + 0.12 * Math.sin(t * 23.1 + seed * 7.3) + 0.08 * Math.sin(t * 41.7 + seed * 3.1) + 0.05 * Math.sin(t * 9.3 + seed);
