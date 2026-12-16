// VOICE-DRIVEN LIP-SYNC (pure functions, deterministic).
// words -> letters/digraphs -> 7 mouth classes -> per-frame track with measured rules:
//   lead the sound by 1 frame, min hold 2 frames (G may keep 2 by stealing from a neighbour, never a 1-frame flash),
//   1-frame in-between (70 % size) when jumping from closed to wide open, short gaps (< 0.14 s) hold a slit,
//   longer gaps and line end -> rest within 2 frames.
// Times are SECONDS on the same clock as the frame `f` the rig gets (f / 30). For identity-warp timelines that is the voice clock.

/** mouth classes: rest, G teeth-grid (M/B/P), S slit (T/D/S/N/L/K/G/TH/SH/CH/R..), F top teeth on lip (F/V),
 *  E wide (EE/I/AY), A open D (AH/AE/AW), O round (OH/OO/OW/W), o small round (unstressed / "you") */
export type Vis = 'rest' | 'G' | 'S' | 'F' | 'E' | 'A' | 'O' | 'o' | 'M';   // 'M' = legacy alias of rest
export type Word3 = [string, number, number];
export type Say = {words: Word3[]; yell?: boolean; gain?: number; lead?: number; vmap?: Partial<Record<string, Vis>>};   // vmap: optional per-line viseme swap (e.g. shaken lines: A->O, no grin-shaped D)
export type LipFrame = {v: Vis; k: number; on: boolean};   // k = size factor (0.7 in-between, 1 normal, >1 stressed); on = inside the line

const norm = (w: string) => w.toLowerCase().replace(/[^a-z']/g, '').replace(/'/g, '');
const OVR: Record<string, Vis[]> = {
  you: ['o', 'O'], your: ['o', 'O'], a: ['o'], the: ['S', 'o'], to: ['S', 'o'], of: ['o', 'F'], i: ['A', 'E'], and: ['A', 'S'],
  it: ['E', 'S'], is: ['E', 'S'], he: ['E'], we: ['o', 'E'], me: ['G', 'E'], be: ['G', 'E'], so: ['S', 'O'], no: ['S', 'O'], oh: ['O'],
  one: ['O', 'A', 'S'], two: ['S', 'O'], who: ['O'], what: ['O', 'A', 'S'], why: ['O', 'A', 'E'], how: ['A', 'O'], now: ['S', 'A', 'O'],
  are: ['A'], our: ['A', 'O'], for: ['F', 'O'], or: ['O'], was: ['O', 'A', 'S'], do: ['S', 'O'], does: ['S', 'A', 'S'], said: ['S', 'E', 'S'],
  laughs: ['S', 'A', 'F', 'S'], laugh: ['S', 'A', 'F'], ring: ['O', 'E', 'S'], louder: ['S', 'A', 'O', 'S', 'o'], bell: ['G', 'E', 'S'],
};
const DIG: [string, Vis | ''][] = [
  ['tch', 'S'], ['igh', 'E'], ['ough', 'O'], ['augh', 'A'],
  ['th', 'S'], ['sh', 'S'], ['ch', 'S'], ['ph', 'F'], ['wh', 'O'], ['ck', 'S'], ['ng', 'S'], ['qu', 'O'], ['gh', ''],
  ['ee', 'E'], ['ea', 'E'], ['ie', 'E'], ['ei', 'E'], ['ai', 'E'], ['ay', 'E'], ['ey', 'E'],
  ['oo', 'O'], ['ou', 'A'], ['ow', 'O'], ['oa', 'O'], ['oe', 'O'], ['oi', 'O'], ['oy', 'O'], ['ew', 'O'], ['ue', 'O'],
  ['au', 'A'], ['aw', 'A'], ['ar', 'A'], ['er', 'o'], ['ir', 'o'], ['ur', 'o'], ['or', 'O'],
  ['ll', 'S'], ['ss', 'S'], ['tt', 'S'], ['dd', 'S'], ['nn', 'S'], ['rr', 'S'], ['mm', 'G'], ['bb', 'G'], ['pp', 'G'], ['ff', 'F'], ['zz', 'S'],
];
const VOW = new Set<Vis>(['E', 'A', 'O', 'o']);
/** letters -> mouth classes (rule based; good enough for a cartoon, and stable) */
/** Voice language. 'en' (default) uses the English spelling rules below. 'id' = Indonesian (also fine for Malay):
 *  spelled the way it sounds, so letters map straight to mouths (no silent e, no -ed, no English overrides).
 *  Call setLipLang('id') once at the top of a video, before any lipTrack/lipAt call. */
let LIP_LANG = 'en';
export function setLipLang(l: string) { LIP_LANG = (l || 'en').toLowerCase().slice(0, 2); }
const DIG_ID: [string, Vis[]][] = [
  ['ng', ['S']], ['ny', ['S']], ['sy', ['S']], ['kh', ['S']], ['ai', ['A', 'E']], ['au', ['A', 'O']], ['oi', ['O', 'E']], ['ei', ['E']],
];
function wordVisID(word: string): Vis[] {
  const w = word.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return [];
  const out: Vis[] = []; let i = 0;
  while (i < w.length) {
    const d = DIG_ID.find(([g]) => w.startsWith(g, i));
    if (d) { out.push(...d[1]); i += d[0].length; continue; }
    const c = w[i];
    if (c === 'a') out.push('A'); else if (c === 'e' || c === 'i') out.push('E'); else if (c === 'o' || c === 'u') out.push('O');
    else if (c === 'm' || c === 'b' || c === 'p') out.push('G'); else if (c === 'f' || c === 'v') out.push('F');
    else if (c === 'w') out.push('o'); else if (c !== 'h') out.push('S');
    i++;
  }
  return out.filter((v, k) => k === 0 || v !== out[k - 1]);
}
export function wordVis(word: string): Vis[] {
  if (LIP_LANG === 'id' || LIP_LANG === 'ms') return wordVisID(word);
  const w = norm(word); if (!w) return [];
  if (OVR[w]) return OVR[w];
  let s = w; if (s.length > 3 && /[^aeiou]e$/.test(s)) s = s.slice(0, -1);           // silent final e
  if (s.length > 3 && /[^aeiou]es$/.test(s) === false && /[^aeiou]ed$/.test(s)) s = s.slice(0, -2) + 'd';   // -ed -> d
  const out: Vis[] = [];
  let i = 0;
  while (i < s.length) {
    let hit = false;
    for (const [g, v] of DIG) if (s.startsWith(g, i)) { if (v) out.push(v); i += g.length; hit = true; break; }
    if (hit) continue;
    const c = s[i], nx = s[i + 1] ?? '', closed = nx && !'aeiouy'.includes(nx) && (i + 2 >= s.length || !'aeiouy'.includes(s[i + 2] ?? ''));
    let v: Vis | '' = 'S';
    if (c === 'a') v = 'A';
    else if (c === 'e') v = 'E';
    else if (c === 'i') v = closed ? 'E' : 'A';            // "stick" E, "fire" A-E
    else if (c === 'o') v = closed ? 'A' : 'O';            // "stop" open, "go" round
    else if (c === 'u') v = closed ? 'A' : 'O';            // "but" open-ish, "rule" round
    else if (c === 'y') v = i === 0 ? 'E' : 'E';
    else if (c === 'w') v = 'o';
    else if (c === 'r') v = 'o';
    else if (c === 'm' || c === 'b' || c === 'p') v = 'G';
    else if (c === 'f' || c === 'v') v = 'F';
    else if (c === 'h') v = '';                           // aspiration: keep the neighbour
    if (v) out.push(v);
    if (c === 'i' && !closed && v === 'A') out.push('E');  // diphthong "ai"
    i++;
  }
  // collapse duplicates
  return out.filter((v, k) => k === 0 || v !== out[k - 1]);
}

type Seg = {v: Vis; a: number; b: number; stress: number};
function segments(words: Word3[]): Seg[] {
  const segs: Seg[] = [];
  const durs = words.map((w) => w[2] - w[1]), mean = durs.reduce((a, b) => a + b, 0) / Math.max(1, durs.length);
  for (const [w, s, e] of words) {
    const vs = wordVis(w); if (!vs.length) continue;
    const wt = vs.map((v) => (VOW.has(v) ? 2.3 : v === 'G' ? 1.2 : 1));
    const tot = wt.reduce((a, b) => a + b, 0);
    const loud = /[!?]/.test(w) ? 1.08 : 1, long = (e - s) > mean * 1.35 ? 1.06 : 1;
    let t = s;
    vs.forEach((v, k) => { const d = (e - s) * wt[k] / tot; segs.push({v, a: t, b: t + d, stress: loud * long}); t += d; });
  }
  return segs;
}
/** minimum frames a mouth shape is held (3 f = 100 ms: calm, readable; 2 f looked like chattering) */
const HOLD = 3;
const RANK: Record<Vis, number> = {A: 7, E: 6, O: 5, o: 4, S: 3, F: 3, G: 2, rest: 0, M: 0};
const OPEN = (v: Vis) => v === 'A' || v === 'E' || v === 'O';

const CACHE = new Map<string, {f0: number; fr: LipFrame[]}>();
/** per-frame mouth track for a speech; cached by content */
export function lipTrack(say: Say | Word3[]): {f0: number; fr: LipFrame[]} {
  const S: Say = Array.isArray(say) ? {words: say} : say;
  const key = JSON.stringify([S.words, S.gain ?? 1, S.lead ?? 1, S.vmap ?? 0]);
  const hit = CACHE.get(key); if (hit) return hit;
  const words = [...S.words].sort((a, b) => a[1] - b[1]);
  if (!words.length) { const r = {f0: 0, fr: []}; CACHE.set(key, r); return r; }
  const segs = segments(words), lead = S.lead ?? 1;
  const f0 = Math.floor(words[0][1] * 30) - 2, f1 = Math.ceil(words[words.length - 1][2] * 30) + 3;
  const raw: {v: Vis; st: number; on: boolean}[] = [];
  for (let f = f0; f <= f1; f++) {
    const t = (f + lead + 0.5) / 30;                                   // lead the sound by `lead` frames (sample mid-frame)
    const sg = segs.find((q) => t >= q.a && t < q.b);
    if (sg) { raw.push({v: sg.v, st: sg.stress, on: true}); continue; }
    // in a gap: short gap -> keep a slit (talking continues), long gap / outside -> rest
    const prev = [...words].reverse().find((w) => w[2] <= t), next = words.find((w) => w[1] > t);
    const gap = prev && next ? next[1] - prev[2] : 9;
    raw.push({v: gap < 0.22 ? 'S' : 'rest', st: 1, on: !!(prev && next)});
  }
  // runs
  type Run = {v: Vis; n: number; st: number; on: boolean};
  let runs: Run[] = [];
  for (const r of raw) { const l = runs[runs.length - 1]; if (l && l.v === r.v) { l.n++; l.st = Math.max(l.st, r.st); } else runs.push({v: r.v, n: 1, st: r.st, on: r.on}); }
  // min hold 2: 1-frame runs are absorbed (vowel-priority neighbour), plosive G steals a frame from a long neighbour instead
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (let i = 0; i < runs.length; i++) {
      const r = runs[i]; if (r.n >= HOLD) continue;
      const L = runs[i - 1], R = runs[i + 1];
      if ((r.v === 'G' || VOW.has(r.v) || r.v === 'F') && ((L && L.n >= HOLD + 1) || (R && R.n >= HOLD + 1))) { const d = L && L.n >= HOLD + 1 && (!R || R.n < HOLD + 1 || L.n >= R.n) ? L : R!; d.n--; r.n++; changed = true; continue; }
      const tgt = !L ? R : !R ? L : (RANK[L.v] >= RANK[R.v] ? L : R);
      if (!tgt) continue; tgt.n += r.n; runs.splice(i, 1); i--; changed = true;
    }
    // re-merge equal neighbours
    const m: Run[] = []; for (const r of runs) { const l = m[m.length - 1]; if (l && l.v === r.v) l.n += r.n; else m.push({...r}); } runs = m;
    if (!changed) break;
  }
  // long consonant holds (>= 5 f) read as a frozen mouth: alternate slit / half-open every 2 frames
  const r2: Run[] = [];
  for (const r of runs) {
    if ((r.v === 'S' || r.v === 'F') && r.n >= 8 && r.on) { let n = r.n, alt = false; while (n > 0) { const k = n <= 5 ? n : 4; r2.push({...r, v: alt ? 'o' : r.v, n: k}); n -= k; alt = !alt; } }
    else r2.push(r);
  }
  runs = r2;
  // frames + closed->wide in-betweens
  const fr: LipFrame[] = [];
  runs.forEach((r, i) => {
    const prev = runs[i - 1], jump = prev && (prev.v === 'rest' || prev.v === 'G' || prev.v === 'M') && OPEN(r.v) && r.n >= 3;
    const vv = (S.vmap?.[r.v] ?? r.v) as Vis;
    for (let k = 0; k < r.n; k++) fr.push({v: vv, k: (jump && k === 0 ? 0.72 : 1) * (S.gain ?? 1) * (OPEN(r.v) ? r.st : 1), on: r.on || r.v !== 'rest'});
  });
  const res = {f0, fr}; CACHE.set(key, res); return res;
}
/** mouth for frame f (null = not speaking at f) */
export function lipAt(say: Say | Word3[] | undefined, f: number): LipFrame | null {
  if (!say) return null; const t = lipTrack(say), i = Math.floor(f) - t.f0;
  if (i < 0 || i >= t.fr.length) return null;
  return t.fr[i];
}
const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'and', 'or', 'it', 'is', 'in', 'on', 'his', 'her', 'he', 'she', 'you', 'i', 'we', 'they', 'that', 'this', 'its', 'at', 'for', 'with', 'be', 'was']);
/** stressed words (frames of their start): content words, longest first, at most one per ~0.55 s; '!'/'?' words always */
export function autoAccents(say: Say | Word3[] | undefined): number[] {
  if (!say) return [];
  const W = Array.isArray(say) ? say : say.words;
  const cand = W.filter((w) => !STOP.has(norm(w[0])) && norm(w[0]).length >= 3)
    .map((w) => ({w, sc: (w[2] - w[1]) + (/[!?]/.test(w[0]) ? 0.2 : 0) + norm(w[0]).length * 0.01}))
    .sort((a, b) => b.sc - a.sc);
  const out: number[] = [];
  for (const c of cand) { const fr = Math.round(c.w[1] * 30); if (out.every((o) => Math.abs(o - fr) > 16)) out.push(fr); if (out.length >= Math.max(1, Math.round(W.length / 3))) break; }
  return out.sort((a, b) => a - b);
}

// ---------- helpers for video builders ----------
export type WordObj = {w: string; s: number; e: number};
/** words_tl.json rows -> [word, start, end] tuples */
export const wordsTL = (rows: WordObj[]): Word3[] => rows.map((r) => [r.w, r.s, r.e]);
/** a contiguous run of words. from/to = index or word text (first match at/after `after` seconds). Optional time shift (s). */
export function sayRange(words: Word3[], from: number | string, to: number | string, opt: {after?: number; shift?: number} = {}): Word3[] {
  const a = opt.after ?? -1, find = (q: number | string, start = 0) => typeof q === 'number' ? q : words.findIndex((w, i) => i >= start && w[1] >= a && norm(w[0]) === norm(q));
  const i0 = find(from), i1 = find(to, Math.max(0, i0)); if (i0 < 0 || i1 < i0) throw new Error(`sayRange: ${from}..${to} not found`);
  const sh = opt.shift ?? 0; return words.slice(i0, i1 + 1).map((w) => [w[0], w[1] + sh, w[2] + sh] as Word3);
}
/** every quoted span ("...") in the narration: [{i0, i1, text, s, e, words}] - give `words` to the quoted character's `say` */
export function quotes(words: Word3[]) {
  const out: {i0: number; i1: number; text: string; s: number; e: number; words: Word3[]}[] = []; let i0 = -1;
  words.forEach((w, i) => {
    const op = /^["“]/.test(w[0]), cl = /["”][^a-z]*$/i.test(w[0]) && !(op && w[0].length < 2);
    if (op && i0 < 0) i0 = i;
    if (i0 >= 0 && (cl && (i > i0 || /["”].*["”]/.test(w[0])))) { const ws = words.slice(i0, i + 1); out.push({i0, i1: i, text: ws.map((q) => q[0]).join(' '), s: ws[0][1], e: ws[ws.length - 1][2], words: ws}); i0 = -1; }
  });
  return out;
}
