// CAMERA v5 CHECKS (run by gates.ts):
//   JITTER     frame-to-frame acceleration that flips sign twice in a row (oscillation / shake) - never in a clean spline move
//   CAPKEY     a caption cannot be placed anywhere without covering the key subject (captionY() returns null)
//   SCREENDIR  two characters swap screen sides across an edit (180-degree rule / eyeline continuity)
//   warnings:  CAPMOVE (caption must leave the 70 % band - the look layer must use captionY), ARRIVE (move's 90 % arrival not on
//              the stressed syllable, -2..+3 frames), RATE (moves / 10 s < 4 or a hold > 2 s), KEYS (key timing / zoom notes),
//              BLUR (frames above 300 %/s - motion blur on), KICK (a legacy camera kick = shake)
import * as THREE from 'three';
import {camAt, applyCam, motion, captionY, TK, MOVES, KEY_WARN, inWhip, charPts, findPerson, ASPECT, TRAVEL, KICKS} from '../camera/camera';
import {TOTAL, oldF} from '../core/clock';
import {stage, velocities} from '../core/staging';
import {WORDS, CAPS} from '@story/timeline';

export type CamIssue = {kind: string; key: string; f: number; msg: string};
export function camChecks(): CamIssue[] {
  const out: CamIssue[] = [], n = TOTAL - 1, add = (kind: string, key: string, f: number, msg: string) => out.push({kind, key, f, msg});
  // ---- JITTER: per component, the frame-to-frame acceleration a[i] = v[i+1] - v[i] flipping sign twice in 3 frames with
  // magnitude > 0.12 % of the frame width / frame^2 (~0.65 px @540). Edits, hidden-cut whips and kicks are skipped. ----
  const M = Array.from({length: n}, (_, f) => motion(f));
  const kick = (f: number) => KICKS.some((q) => f / 30 > q.t - 0.1 && f / 30 < q.t + 0.45);
  const ok = (f: number) => f >= 0 && f < n && !M[f].cut && !inWhip(f / 30) && !inWhip((f + 1) / 30) && !kick(f);
  for (const q of KICKS) add('KICK', 'all', Math.round(q.t * 30), `camera kick (shake) at ${q.t.toFixed(2)} s - top Shorts never shake the camera; let the VFX carry the hit`);
  const comp = (m: ReturnType<typeof motion>) => [m.tx, m.ty, m.lz * 88.9];
  for (let f = 1; f + 2 < n; f++) {
    if (!ok(f - 1) || !ok(f) || !ok(f + 1) || !ok(f + 2)) continue;
    for (let c = 0; c < 3; c++) {
      const a0 = comp(M[f])[c] - comp(M[f - 1])[c], a1 = comp(M[f + 1])[c] - comp(M[f])[c], a2 = comp(M[f + 2])[c] - comp(M[f + 1])[c], th = 0.12;
      if (a0 * a1 < 0 && a1 * a2 < 0 && Math.min(Math.abs(a0), Math.abs(a1), Math.abs(a2)) > th) { add('JITTER', camAt(f / 30).key, f, `${['x', 'y', 'zoom'][c]} acceleration oscillates ${a0.toFixed(2)} ${a1.toFixed(2)} ${a2.toFixed(2)} %W/f2`); break; }
    }
  }
  // ---- BLUR (info) ----
  const fast = M.map((m, f) => (m.blur && ok(f) ? f : -1)).filter((f) => f >= 0);
  if (fast.length) add('BLUR', 'all', fast[0], `${fast.length} frames above 300 %/s (motion blur on), e.g. ${fast.slice(0, 6).map((f) => (f / 30).toFixed(2)).join(' ')} s`);
  // ---- captions vs the key subject ----
  for (let i = 0; i < CAPS.length; i++) {
    const [a, b] = CAPS[i], t0 = WORDS[a][1], t1 = Math.min(WORDS[b][2] + 0.6, CAPS[i + 1] ? WORDS[CAPS[i + 1][0]][1] : 1e9, TOTAL / 30 - 1 / 30);
    if (t0 >= TOTAL / 30) continue;
    const y = captionY(t0, t1), txt = WORDS.slice(a, b + 1).map((w) => w[0]).join(' '), f = Math.round(t0 * 30), key = camAt(t0).key;
    if (y === null) add('CAPKEY', key, f, `caption "${txt}" (${t0.toFixed(2)}-${t1.toFixed(2)} s) covers the key subject at every height - reframe`);
    else if (y !== 0.70) add('CAPMOVE', key, f, `caption "${txt}" must sit at ${Math.round(y * 100)} % (key subject under the 70 % band)`);
  }
  // ---- screen direction across edits: subject characters keep their left/right order ----
  const cam = new THREE.PerspectiveCamera(40, ASPECT, 0.05, 500);
  const order = (rt: number) => { const c = camAt(rt); applyCam(cam, c); const f = oldF(rt), st = stage(f), vel = velocities(f, st), subs = new Set(c.setup.sub.map((x) => x.replace(/^(arms|head|eye|hand):/, '')));
    const r: Record<string, {x: number; vis: boolean; subj: boolean}> = {};
    st.people.forEach((p, i) => { if (p.bg) return; const q = charPts(p, f, c.p, vel[i]).head.clone().project(cam); if (q.z > 1) return; r[p.who] = {x: q.x, vis: Math.abs(q.x) < 1 && Math.abs(q.y) < 1, subj: subs.has(p.who)}; });
    return r; };
  for (let i = 1; i < TK.length; i++) {
    const ta = TK[i].t0 - 2 / 30, tb = Math.min(TK[i].t1 - 1 / 30, TK[i].t0 + 0.35), A = order(ta), B = order(tb), names = Object.keys(A).filter((k) => B[k]);
    for (let p = 0; p < names.length; p++) for (let q = p + 1; q < names.length; q++) {
      const u = names[p], v = names[q]; if (!(A[u].subj || A[v].subj || B[u].subj || B[v].subj)) continue;
      if (!((A[u].vis && A[v].vis) || (B[u].vis && B[v].vis))) continue;
      if (Math.sign(A[u].x - A[v].x) !== Math.sign(B[u].x - B[v].x) && Math.abs(A[u].x - A[v].x) > 0.1 && Math.abs(B[u].x - B[v].x) > 0.1)
        add('SCREENDIR', TK[i].name + '0', Math.round(TK[i].t0 * 30), `${u} / ${v} swap screen sides across the edit ${TK[i - 1].name} -> ${TK[i].name} (crossing the line)`);
    }
  }
  void findPerson;
  // ---- arrivals on the stressed syllable (measured image travel) ----
  const raw = M.map((m) => m.speed);
  for (const m of MOVES) { if (!m.word || m.shot === 'follow') continue;
    const a = Math.floor(m.ts * 30), b = Math.min(n - 1, Math.ceil(m.te * 30)); let tot = 0; const cum: number[] = [];
    for (let f = a; f <= b; f++) { tot += ok(f) ? raw[f] : 0; cum.push(tot); }
    const t90 = (a + cum.findIndex((c) => c >= 0.9 * tot) + 1) / 30, d = Math.round((t90 - m.word.t) * 30);
    if (d < -2 || d > 3) add('ARRIVE', m.take + m.j, Math.round(t90 * 30), `"${m.word.text}" arrival ${d >= 0 ? '+' : ''}${d} frames from its stressed syllable (target -2..+3)`);
  }
  // ---- rhythm per take ----
  for (const t of TK) { const dur = t.t1 - t.t0, mv = t.ks.length - 1; if (dur < 2.5) continue;
    if (mv / dur * 10 < 4) add('RATE', t.name + '0', Math.round(t.t0 * 30), `${mv} moves in ${dur.toFixed(1)} s = ${(mv / dur * 10).toFixed(1)} / 10 s (top Shorts 5.7-6.0, never under 4)`);
    for (let j = 0; j < t.ks.length; j++) { const k = t.ks[j], end = j + 1 < t.ks.length ? t.ks[j + 1].ts : t.t1, hold = end - Math.max(k.te, k.arr);
      if (hold > 2.0 && k.shot !== 'macro' && k.shot !== 'xray' && k.shot !== 'follow') add('RATE', t.name + j, Math.round(k.arr * 30), `hold ${hold.toFixed(1)} s (reference: 0.6-0.9 s; macros / xrays may hold >= 2 s)`); } }
  for (const w of KEY_WARN) add('KEYS', w.take + w.j, 0, w.msg);
  void TRAVEL;
  return out;
}
