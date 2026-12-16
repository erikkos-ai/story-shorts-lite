// RENDER captions: measured reference style (1–3 words, heavy white, dark outline, centred at ~70 % height),
// plus placement: a video can pin captions per time range (CAPTIONS[].y) and/or name world points to keep clear
// (CAPTIONS[].avoid, and every KEYS object automatically). The solver moves a caption chunk off the key object
// (70 % -> 79 % -> 60 % -> 30 %), decided once per chunk so captions never jump mid-phrase.
import React from 'react';
import * as THREE from 'three';
import {delayRender, continueRender, staticFile} from 'remotion';
import * as LOOK from '@story/look';
import {WORDS, CAPS} from '@story/timeline';
import {camAt, oldF} from '../camera/camera';
import {stage} from '../core/staging';
import {applySide, timeOf, keysAt, ASPECT, type SideState} from './side';
import type {V3} from '../look/moods';

export type CaptionRule = {from: number | string; to: number | string; y?: number; avoid?: V3 | V3[]; r?: number; hide?: boolean};
const RULES: CaptionRule[] = (LOOK as any).CAPTIONS ?? [];
const ruleAt = (t: number) => RULES.find((r) => t >= timeOf(r.from) - 1e-6 && t < timeOf(r.to));

const cam = new THREE.PerspectiveCamera(40, ASPECT, 0.05, 450);
const HALF = 0.045 * (((LOOK as any).CAPTION_STYLE?.size ?? 74) / 74);   // caption half height (fraction of frame height), scales with CAPTION_STYLE.size
/** screen y (0 = top) + radius of world points at time t */
function screenPts(t: number, pts: {p: V3; r: number}[]) {
  applySide(cam, camAt(t), 0);
  return pts.map(({p, r}) => { const v = new THREE.Vector3(...p), d = v.distanceTo(cam.position), s = v.clone().project(cam);
    const rr = r / (d * Math.tan(cam.fov * Math.PI / 360)) / 2; return {y: 0.5 - s.y / 2, x: 0.5 + s.x / 2, r: rr, ok: s.z < 1 && Math.abs(s.x) < 1.1}; });
}
const memo = new Map<number, {y: number; hide: boolean}>();
export function captionPlace(ci: number): {y: number; hide: boolean} {
  const hit = memo.get(ci); if (hit) return hit;
  const [a, b] = CAPS[ci], ts = WORDS[a][1], te = WORDS[b][2], rule = ruleAt(ts);
  const base = rule?.y ?? 0.7;
  const pts: {p: V3; r: number}[] = [];
  if (rule?.avoid) { const A = (Array.isArray(rule.avoid[0]) ? rule.avoid : [rule.avoid]) as V3[]; A.forEach((p) => pts.push({p, r: rule.r ?? 0.3})); }
  keysAt(ts).forEach((k) => pts.push({p: k.at, r: k.r}));
  // faces are never covered: every on-stage head (not background extras) is a point to keep clear
  stage(oldF(ts)).people.filter((q) => !q.bg).forEach((q) => pts.push({p: [q.p[0], q.p[1] + (q.sit ? 1.0 : 1.42), q.p[2]], r: 0.3}));
  let y = base;
  if (pts.length && rule?.y === undefined) {
    const S = [...screenPts(ts, pts), ...screenPts((ts + te) / 2, pts)].filter((q) => q.ok);
    const clear = (cy: number) => S.every((q) => Math.abs(q.y - cy) > HALF + q.r);
    y = [base, 0.79, 0.6, 0.3].find(clear) ?? base;
  }
  const out = {y, hide: !!rule?.hide}; memo.set(ci, out); return out;
}

// optional per-video style (look.ts CAPTION_STYLE); defaults = the measured reference style above. fontUrl (public/ path) + font: a
// bundled font face, loaded once before the first frame renders
type CapStyle = {proper?: string[]; size?: number; stroke?: number; upper?: boolean; keepCase?: boolean; font?: string; fontUrl?: string; weight?: number; shadow?: number; shadowA?: number};
const CSTY = ((LOOK as any).CAPTION_STYLE ?? {}) as CapStyle;
if (CSTY.fontUrl && CSTY.font && typeof document !== 'undefined' && typeof FontFace !== 'undefined') {
  const h = delayRender('caption font'), fam = CSTY.font.split(',')[0].replace(/["']/g, '').trim();
  new FontFace(fam, `url(${staticFile(CSTY.fontUrl)})`, {weight: '400 800'}).load().then((f) => { (document as any).fonts.add(f); continueRender(h); }).catch(() => continueRender(h));
}
export const Caption: React.FC<{rt: number; width: number; height: number; S?: SideState}> = ({rt, width, height}) => {
  const t = rt; let ci = -1;
  for (let i = 0; i < CAPS.length; i++) if (WORDS[CAPS[i][0]][1] <= t) ci = i;
  if (ci < 0) return null;
  const [a, b] = CAPS[ci], end = WORDS[b][2] + 0.6, next = CAPS[ci + 1] ? WORDS[CAPS[ci + 1][0]][1] : 1e9;
  if (t > Math.min(end, next)) return null;
  const pl = captionPlace(ci); if (pl.hide) return null;
  const txt = WORDS.slice(a, b + 1).map((w) => w[0]).join(' ').toLowerCase(), k = width / 1080;
  const CS = CSTY;
  return <div style={{position: 'absolute', left: 0, right: 0, top: height * pl.y, transform: 'translateY(-50%)', textAlign: 'center', fontFamily: CS.font ?? 'Impact, "Arial Black", sans-serif',
    fontSize: (CS.size ?? 74) * k, fontWeight: CS.weight ?? 400, lineHeight: 1.02, color: '#fff', WebkitTextStroke: `${(CS.stroke ?? 11) * k}px #1b1426`, paintOrder: 'stroke fill', padding: `0 ${50 * k}px`,
    textShadow: `0 ${(CS.shadow ?? 4) * k}px ${(CS.shadow ?? 4) * 2.5 * k}px rgba(20,10,30,${CS.shadowA ?? 0.45})`}}>{CS.upper ? txt.toUpperCase() : CS.keepCase ? WORDS.slice(a, b + 1).map((w) => w[0]).join(' ') : CS.proper ? txt.replace(/[a-z]+/g, (w) => (CS.proper!.includes(w) ? w[0].toUpperCase() + w.slice(1) : w)) : txt}</div>;
};
