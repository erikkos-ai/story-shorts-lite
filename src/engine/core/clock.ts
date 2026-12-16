// ENGINE core/clock: time helpers shared by every video. Story timing comes from '@story/timeline'
// (generated from the real voice: WORDS, CAPS, SHOT_START, OLD_TOTAL, SHOT_REAL, WORDS_REAL, END_REAL, VOICE_END, WARP, warp).
// v5 (camera team):
//   - SCENE CLOCK: `warp(rt)` = story warp of the scene time. A take can slow the scene down (slow motion) -> camera.ts
//     registers the speed curve with setSceneClock(); everything that renders staging via warp()/oldF() follows it.
//   - WORD REFS: w('glass'), w('glass#2'), w(17) -> the stressed-syllable onset of a spoken word (keys arrive ON it).
import * as THREE from 'three';
import {SHOT_START, OLD_TOTAL, SHOT_REAL, WORDS_REAL, END_REAL, VOICE_END, WARP, warp as storyWarp} from '@story/timeline';
export const FPS = 30;
export const TOTAL = Math.ceil(VOICE_END * 30);

// ---------- math ----------
export const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (t: number) => { t = cl(t); return t * t * (3 - 2 * t); };
export const sm01 = ease;
export const pop = (t: number) => { t = cl(t); return t < 1 ? 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) : 1; }; // overshoot 0->1
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export type V3 = [number, number, number];
export const lerp3 = (a: V3, b: V3, t: number) => V(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, '');

// ---------- scene clock (slow motion) ----------
/** real (voice) seconds -> scene seconds. Identity unless a take declares `slow` (registered by camera.ts). */
let SCENE: ((rt: number) => number) | null = null, SCALE: ((rt: number) => number) | null = null;
export function setSceneClock(fn: ((rt: number) => number) | null, scale: ((rt: number) => number) | null = null) { SCENE = fn; SCALE = scale; SPAN = null; }
export const sceneTime = (rt: number) => (SCENE ? SCENE(rt) : rt);
/** scene speed at real time rt (1 = normal, 0.2 = 5x slow motion) - for sound / VFX / particles */
export const timeScale = (rt: number) => (SCALE ? SCALE(rt) : 1);
/** real seconds -> staging (old timeline) seconds: story warp of the scene clock */
export const warp = (rt: number) => storyWarp(sceneTime(rt));

// ---------- staging clock (old frames) ----------
export const SH = Object.entries(SHOT_START).sort((a, b) => a[1] - b[1]);
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SH.length && SH[i + 1][1] <= f) i++; const a = SH[i][1], b = i + 1 < SH.length ? SH[i + 1][1] : OLD_TOTAL; return {name: SH[i][0], lf: f - a, len: b - a, t: (f - a) / (b - a)}; };
export const S = (n: string) => SHOT_START[n];
/** local frame (in shot `shot`) at which `word` starts */
export const W = (shot: string, word: string) => { const a = SHOT_REAL[shot]; const w = WORDS_REAL.find((q) => q[1] >= a - 0.01 && norm(q[0]) === norm(word)); if (!w) throw new Error('word ' + word); return Math.round((w[1] - a) * 30); };

// ---------- real clock (voice seconds) ----------
export const oldF = (rt: number) => warp(rt) * 30;
/** old-timeline seconds -> real seconds (inverse of the story warp; ignores slow motion) */
export const realOf = (os: number) => {
  const A = WARP; if (os <= 0) return 0;
  for (let i = 1; i < A.length; i++) if (os <= A[i][1]) { const [a0, b0] = A[i - 1], [a1, b1] = A[i]; return a0 + (a1 - a0) * (os - b0) / Math.max(1e-6, b1 - b0); }
  return A[A.length - 1][0] + (os - A[A.length - 1][1]);
};
/** real-time span [first, last frame] (seconds) during which the STAGING shows each shot */
let SPAN: Record<string, [number, number]> | null = null;
export const span = (n: string) => { if (!SPAN) { SPAN = {}; for (let i = 0; i < TOTAL; i++) { const k = shotAt(oldF(i / 30)).name; if (!SPAN[k]) SPAN[k] = [i / 30, i / 30]; SPAN[k][1] = i / 30; } } return SPAN[n] ?? [SHOT_REAL[n] ?? 0, SHOT_REAL[n] ?? 0]; };
const SHOTS = Object.entries(SHOT_REAL).sort((a, b) => a[1] - b[1]);
export const shotEndReal = (n: string) => { const i = SHOTS.findIndex((s) => s[0] === n); return i + 1 < SHOTS.length ? SHOTS[i + 1][1] : END_REAL; };
/** real start time of the n-th occurrence of `word` inside shot `shot` */
export const T = (shot: string, word: string, n = 1) => {
  const a = SHOT_REAL[shot], b = shotEndReal(shot); let k = 0;
  for (const w of WORDS_REAL) if (w[1] >= a - 0.01 && w[1] < b - 0.01 && norm(w[0]) === norm(word) && ++k === n) return w[1];
  throw new Error(`word ${word}#${n} not in shot ${shot}`);
};

// ---------- word refs (v5): key a camera move on the STRESSED SYLLABLE of a spoken word ----------
/** a spoken word: index into WORDS_REAL (= words_tl.json order), start/end and the estimated stressed-syllable onset `t` */
export type WordRef = {word: number; text: string; s: number; e: number; t: number};
const VOW = /[aeiouy]+/g;
/** syllable count + index of the stressed syllable (English heuristics: nouns/adjectives stress the first syllable,
 *  -tion/-sion/-ic/-ity/-ian put it before the suffix, un-/re-/be-/de-/a- prefixes push it to the second) */
export function stressOf(word: string): {n: number; k: number} {
  let x = norm(word).replace(/'s$/, ''); if (!x) return {n: 1, k: 0};
  x = x.replace(/e$/, '');                                     // silent final e
  const n = Math.max(1, (x.match(VOW) ?? []).length);
  if (n === 1) return {n, k: 0};
  if (/(tion|sion|ic|ical|ity|ian|ious|ial)$/.test(x)) return {n, k: Math.max(0, n - 2)};
  if (/^(un|re|be|de|a|ex|in|con|com|pro)[^aeiouy]/.test(x) && n >= 2 && !/^(an|ev|ab|in[^aeiou]*e)/.test(x)) return {n, k: 1};
  return {n, k: 0};
}
const mkRef = (i: number): WordRef => {
  const [text, s, e] = WORDS_REAL[i] as [string, number, number], {n, k} = stressOf(text), L = Math.max(0.04, e - s);
  // syllables share the word evenly; the vowel nucleus starts ~30 ms (or 20 % of the syllable) after the syllable onset
  const t = s + L * k / n + Math.min(0.03, 0.2 * L / n);
  return {word: i, text, s, e, t};
};
/** w(17) = word #17; w('rod') = first 'rod'; w('rod#2') or w('rod', 2) = second; w('rod', {after: 10}) = first after 10 s */
export function w(q: number | string, n: number | {after?: number; n?: number} = 1): WordRef {
  if (typeof q === 'number') { if (!WORDS_REAL[q]) throw new Error(`word index ${q} out of range (0..${WORDS_REAL.length - 1})`); return mkRef(q); }
  let k = typeof n === 'number' ? n : n.n ?? 1; const after = typeof n === 'number' ? -1 : n.after ?? -1;
  const m = q.match(/^(.*)#(\d+)$/); if (m) { q = m[1]; k = +m[2]; }
  let c = 0;
  for (let i = 0; i < WORDS_REAL.length; i++) if (WORDS_REAL[i][1] >= after && norm(WORDS_REAL[i][0]) === norm(q) && ++c === k) return mkRef(i);
  throw new Error(`word '${q}' #${k}${after >= 0 ? ' after ' + after + 's' : ''} not in the voice`);
}
export const isWord = (x: unknown): x is WordRef => !!x && typeof x === 'object' && 'word' in (x as object) && 't' in (x as object);
export {SHOT_REAL, END_REAL, WORDS_REAL};
