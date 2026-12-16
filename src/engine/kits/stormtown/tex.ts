// STORMTOWN procedural textures (Canvas2D): hand-drawn line detail in the flat-cartoon style: plum ink joints, flat fills,
// soft large-scale grime. Light textures are tinted per part with vertex colour. All cached (built once).
import * as THREE from 'three';
import {RNG} from './ink';

const INKS = 'rgba(36,23,38,';
const cache = new Map<string, THREE.Texture>();
const cv = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
const fin = (key: string, c: HTMLCanvasElement, rep = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; cache.set(key, t); return t; };
const memo = (key: string, f: () => THREE.Texture) => cache.get(key) ?? f();
export const SERIF = '"Georgia", "Times New Roman", "Baskerville", serif';
const blot = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, n: number, col: string, a: number, sz: number) => {
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = sz * (0.4 + r()); const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, `rgba(${col},${a * r()})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2); }
};
const speck = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, n: number, col: string, a: number, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${col},${a * r()})`; g.fillRect(r() * w, r() * h, s, s); } };

/** stucco (near white, tinted by vertex colour): patches, hairline cracks, a few bricks showing where plaster fell. 1 repeat = 4 m */
export const stucco = () => memo('stucco', () => {
  const [c, g] = cv(512, 512), r = RNG(5); g.fillStyle = '#f3ece2'; g.fillRect(0, 0, 512, 512);
  blot(g, r, 512, 512, 26, '120,90,80', 0.06, 140); blot(g, r, 512, 512, 20, '255,250,240', 0.18, 120);
  { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(90,60,60,.10)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); }
  speck(g, r, 512, 512, 2500, '80,60,60', 0.12, 2);
  {   // one fallen-plaster patch with bricks, irregular outline
    const x = 300, y = 360, pts: [number, number][] = []; for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, rr = 34 + r() * 26; pts.push([x + Math.cos(a) * rr * 1.5, y + Math.sin(a) * rr * 0.8]); }
    g.beginPath(); pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fillStyle = '#d8a088'; g.fill();
    g.save(); g.clip(); g.strokeStyle = INKS + '.4)'; g.lineWidth = 2; for (let yy = y - 60; yy < y + 60; yy += 11) { g.beginPath(); g.moveTo(x - 100, yy); g.lineTo(x + 100, yy); g.stroke(); for (let xx = x - 100 + ((yy / 11) % 2) * 13; xx < x + 100; xx += 26) { g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, yy + 11); g.stroke(); } } g.restore();
    g.beginPath(); pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.strokeStyle = INKS + '.5)'; g.lineWidth = 2.5; g.stroke();
  }
  g.strokeStyle = INKS + '.35)'; g.lineWidth = 1.5; for (let k = 0; k < 6; k++) { let x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 30; y += 8 + r() * 14; g.lineTo(x, y); } g.stroke(); }
  return fin('stucco', c);
});

/** dressed stone blocks with plum joints (church, tower, plinths, fountain). 1 repeat = 2 m */
export const ashlar = (base = '#d9c7a4') => memo('ashlar' + base, () => {
  const [c, g] = cv(512, 512), r = RNG(9), col = new THREE.Color(base); g.fillStyle = '#9a8a74'; g.fillRect(0, 0, 512, 512);
  const rows = 8, rh = 512 / rows;
  for (let j = 0; j < rows; j++) { let x = j % 2 ? -64 : 0; while (x < 512) { const w = 96 + Math.floor(r() * 3) * 32, v = 0.86 + r() * 0.2, cc = col.clone().multiplyScalar(v);
    g.fillStyle = '#' + cc.getHexString(); g.fillRect(x + 3, j * rh + 3, w - 6, rh - 6);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 3, j * rh + 3, w - 6, 5); g.fillStyle = 'rgba(40,20,50,.14)'; g.fillRect(x + 3, j * rh + rh - 9, w - 6, 6);
    speck(g, r, 0, 0, 0, '0,0,0', 0); for (let k = 0; k < 18; k++) { g.fillStyle = `rgba(60,40,50,${0.12 * r()})`; g.fillRect(x + 6 + r() * (w - 12), j * rh + 6 + r() * (rh - 12), 3, 3); }
    g.strokeStyle = INKS + '.55)'; g.lineWidth = 2.5; g.strokeRect(x + 3, j * rh + 3, w - 6, rh - 6); x += w; } }
  blot(g, r, 512, 512, 14, '70,60,50', 0.16, 120);
  return fin('ashlar' + base, c);
});

/** fan-pattern cobbles. 1 repeat = 3 m */
export const cobbles = (base = '#a99a88') => memo('cob' + base, () => {
  const [c, g] = cv(1024, 1024), r = RNG(3), col = new THREE.Color(base); g.fillStyle = '#4e4250'; g.fillRect(0, 0, 1024, 1024);
  const R0 = 256;
  for (let row = -1; row < 9; row++) for (let a = -1; a < 5; a++) {
    const cx = a * R0 + (row % 2 ? R0 / 2 : 0), cy = row * (R0 / 2);
    for (let ring = 4; ring >= 1; ring--) { const rr = (ring / 4) * R0 * 0.7, n = 3 + ring * 3;
      for (let k = 0; k < n; k++) { const t0 = Math.PI + (k / n) * Math.PI, x = cx + Math.cos(t0 + Math.PI / n) * rr, y = cy + R0 / 2 + Math.sin(t0 + Math.PI / n) * rr * 0.98 + 0;
        const s = (R0 * 0.7) / 4 * 0.46, v = 0.8 + r() * 0.35, cc = col.clone().multiplyScalar(v).offsetHSL((r() - 0.5) * 0.04, 0, 0);
        g.fillStyle = '#' + cc.getHexString(); g.beginPath(); g.ellipse(x, y, s * (0.9 + r() * 0.25), s * (0.75 + r() * 0.2), t0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,250,240,.22)'; g.beginPath(); g.ellipse(x - s * 0.2, y - s * 0.25, s * 0.45, s * 0.28, t0, 0, 7); g.fill();
        g.strokeStyle = INKS + '.6)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, s * 0.95, s * 0.8, t0, 0, 7); g.stroke(); } }
  }
  blot(g, r, 1024, 1024, 30, '40,30,40', 0.18, 160);
  return fin('cob' + base, c);
});

/** coppi: curved terracotta roof tiles in vertical channels with drawn overlaps. 1 repeat = 2 m */
export const coppi = () => memo('coppi', () => {
  const [c, g] = cv(512, 512), r = RNG(17); g.fillStyle = '#5a2a22'; g.fillRect(0, 0, 512, 512);
  const cw = 512 / 10, th = 512 / 8;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 9; j++) { const x = i * cw, y = j * th - (i % 2) * th * 0.5, v = 0.85 + r() * 0.3;
    const cc = new THREE.Color('#c0784e').multiplyScalar(v).offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, 0);
    const gr = g.createLinearGradient(x, 0, x + cw, 0); gr.addColorStop(0, '#' + cc.clone().multiplyScalar(0.62).getHexString()); gr.addColorStop(0.45, '#' + cc.getHexString()); gr.addColorStop(0.7, '#' + cc.clone().multiplyScalar(1.12).getHexString()); gr.addColorStop(1, '#' + cc.clone().multiplyScalar(0.6).getHexString());
    g.fillStyle = gr; g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + cw - 2, y); g.lineTo(x + cw - 4, y + th + 4); g.quadraticCurveTo(x + cw / 2, y + th + 14, x + 4, y + th + 4); g.closePath(); g.fill();
    g.strokeStyle = INKS + '.6)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + 4, y + th + 4); g.quadraticCurveTo(x + cw / 2, y + th + 14, x + cw - 4, y + th + 4); g.stroke();
    g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 2, y + th); g.stroke();
    if (r() < 0.15) { g.fillStyle = 'rgba(110,120,60,.35)'; g.beginPath(); g.ellipse(x + cw / 2, y + th * 0.6, 10, 6, 0, 0, 7); g.fill(); } }
  blot(g, r, 512, 512, 12, '60,30,30', 0.2, 100);
  return fin('coppi', c);
});

/** weathered planks with nails, knots, grain. vertical = boards run up. 1 repeat = 2 m */
export const planks = (base = '#9a6a42', vertical = true, n = 8, seed = 4) => memo(`pl${base}${vertical}${n}${seed}`, () => {
  const [c, g] = cv(512, 512), r = RNG(seed), col = new THREE.Color(base), w = 512 / n;
  for (let i = 0; i < n; i++) { const v = 0.82 + r() * 0.3, cc = col.clone().multiplyScalar(v); g.fillStyle = '#' + cc.getHexString(); g.fillRect(i * w, 0, w, 512);
    g.strokeStyle = 'rgba(40,20,20,.22)'; g.lineWidth = 1.5; for (let k = 0; k < 5; k++) { const x0 = i * w + 4 + r() * (w - 8); g.beginPath(); g.moveTo(x0, 0); for (let y = 0; y <= 512; y += 32) g.lineTo(x0 + Math.sin(y * 0.02 + k) * 3, y); g.stroke(); }
    if (r() < 0.6) { const ky = r() * 512, kx = i * w + w / 2; g.fillStyle = 'rgba(60,30,20,.55)'; g.beginPath(); g.ellipse(kx, ky, 5, 10, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(60,30,20,.3)'; g.beginPath(); g.ellipse(kx, ky, 9, 18, 0, 0, 7); g.stroke(); }
    g.fillStyle = 'rgba(255,240,220,.15)'; g.fillRect(i * w + 3, 0, 4, 512);
    const sy = r() * 512; g.strokeStyle = INKS + '.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(i * w, sy); g.lineTo(i * w + w, sy); g.stroke();
    g.fillStyle = INKS + '.7)'; for (const y of [40, 300]) { g.beginPath(); g.arc(i * w + w / 2, y, 3, 0, 7); g.fill(); }
    g.fillStyle = INKS + '.75)'; g.fillRect(i * w, 0, 3, 512); }
  blot(g, r, 512, 512, 10, '40,25,25', 0.2, 120);
  if (!vertical) { const [c2, g2] = cv(512, 512); g2.translate(256, 256); g2.rotate(Math.PI / 2); g2.drawImage(c, -256, -256); return fin(`pl${base}${vertical}${n}${seed}`, c2); }
  return fin(`pl${base}${vertical}${n}${seed}`, c);
});

/** louvred shutter slats. 1 repeat = 1 shutter (uses box UV, not projected) */
export const slats = () => memo('slats', () => {
  const [c, g] = cv(128, 256); g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = INKS + '.6)'; g.lineWidth = 3; g.strokeRect(6, 6, 116, 244);
  for (let y = 18; y < 248; y += 13) { g.fillStyle = 'rgba(40,30,60,.28)'; g.fillRect(12, y + 7, 104, 5); g.strokeStyle = INKS + '.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(12, y); g.lineTo(116, y); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(10, 10, 4, 236);
  return fin('slats', c, false);
});

/** packed dirt / lane, with pebbles and wheel ruts. 1 repeat = 4 m */
export const dirt = (base = '#a47c55') => memo('dirt' + base, () => {
  const [c, g] = cv(512, 512), r = RNG(8); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  blot(g, r, 512, 512, 40, '70,45,30', 0.25, 80); blot(g, r, 512, 512, 25, '230,200,160', 0.2, 60);
  speck(g, r, 512, 512, 3000, '50,30,20', 0.3, 2); speck(g, r, 512, 512, 1200, '255,240,210', 0.25, 2);
  for (let k = 0; k < 70; k++) { const x = r() * 512, y = r() * 512, s = 2 + r() * 5; g.fillStyle = `rgba(${200 + r() * 40},${180 + r() * 30},${150 + r() * 30},1)`; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill(); g.strokeStyle = INKS + '.6)'; g.lineWidth = 1.2; g.stroke(); }
  return fin('dirt' + base, c);
});

/** grass with blade strokes. 1 repeat = 3 m */
export const grass = (base = '#7f9a3e') => memo('grass' + base, () => {
  const [c, g] = cv(512, 512), r = RNG(12); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  blot(g, r, 512, 512, 40, '40,70,30', 0.25, 90); blot(g, r, 512, 512, 30, '220,220,120', 0.2, 70);
  for (let k = 0; k < 2200; k++) { const x = r() * 512, y = r() * 512, h = 5 + r() * 9; g.strokeStyle = r() < 0.5 ? 'rgba(50,80,30,.45)' : 'rgba(200,210,110,.35)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - h); g.stroke(); }
  return fin('grass' + base, c);
});

/** vineyard rows on hills (green stripes with posts). 1 repeat = 8 m */
export const vines = () => memo('vines', () => {
  const [c, g] = cv(256, 256), r = RNG(21); g.fillStyle = '#7a6440'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { const x = i * 32 + 6; g.fillStyle = '#4e7a32'; for (let y = 0; y < 256; y += 6) { g.beginPath(); g.ellipse(x + 10 + (r() - 0.5) * 3, y, 9 + r() * 3, 6, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(150,190,80,.6)'; for (let y = 0; y < 256; y += 9) g.fillRect(x + 4 + r() * 8, y, 4, 3); g.fillStyle = INKS + '.45)'; g.fillRect(x + 21, 0, 2, 256); }
  return fin('vines', c);
});

/** striped canvas awning (two colours), with scallop alpha at the bottom when scallop=true (box UV) */
export const stripes = (a: string, b: string) => memo('str' + a + b, () => {
  const [c, g] = cv(256, 128); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 32, 0, 32, 128); }
  g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 26, 0, 6, 128); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, 256, 6);
  return fin('str' + a + b, c);
});

/** wooden door with iron studs and arched head shape painted on (box front UV) */
export const doorTex = (base = '#6a3a24', studs = true) => memo('door' + base + studs, () => {
  const [c, g] = cv(256, 512), r = RNG(2), col = new THREE.Color(base); g.fillStyle = base; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#' + col.clone().multiplyScalar(0.85 + r() * 0.3).getHexString(); g.fillRect(i * 42.7, 0, 42.7, 512); g.fillStyle = INKS + '.6)'; g.fillRect(i * 42.7, 0, 3, 512); }
  g.strokeStyle = INKS + '.7)'; g.lineWidth = 6; g.strokeRect(14, 14, 228, 484); g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 512); g.stroke();
  if (studs) { g.fillStyle = '#2a2430'; for (let y = 40; y < 500; y += 52) for (let x = 36; x < 240; x += 46) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } g.fillStyle = '#3a3440'; for (const y of [110, 400]) g.fillRect(14, y, 228, 12); }
  g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(110, 270, 9, 0, 7); g.arc(146, 270, 9, 0, 7); g.fill();
  return fin('door' + base + studs, c, false);
});

/** window pane: dark interior with a warm hint + reflection; night = lit */
export const windowTex = (lit = false) => memo('win' + lit, () => {
  const [c, g] = cv(128, 192), gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, lit ? '#ffd27a' : '#3a4266'); gr.addColorStop(1, lit ? '#e08a3a' : '#1e1a30');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 192); if (!lit) { g.fillStyle = 'rgba(255,220,170,.12)'; g.fillRect(10, 110, 108, 80); }
  g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(70, 0); g.lineTo(100, 0); g.lineTo(40, 192); g.lineTo(10, 192); g.closePath(); g.fill();
  g.fillStyle = '#efe4cc'; g.fillRect(60, 0, 8, 192); g.fillRect(0, 92, 128, 8); g.strokeStyle = INKS + '.8)'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 186);
  return fin('win' + lit, c, false);
});

/** painted Italian shop sign: serif lettering, cream on colour, drop shadow, drawn border */
export function signTex(text: string, bg = '#7a2a22', fg = '#f6e7c4', sub?: string, w = 1024, h = 256) {
  return memo(`sg${text}${bg}${fg}${sub}${w}${h}`, () => {
    const [c, g] = cv(w, h), r = RNG(text.length * 7); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, (i * h) / 6, w, 3); }
    g.strokeStyle = fg; g.lineWidth = h * 0.035; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16); g.strokeStyle = INKS + '1)'; g.lineWidth = h * 0.04; g.strokeRect(h * 0.02, h * 0.02, w - h * 0.04, h - h * 0.04);
    g.textAlign = 'center'; g.textBaseline = 'middle'; const main = sub ? 0.42 : 0.52;
    let fs = h * (sub ? 0.46 : 0.6); g.font = `bold ${fs}px ${SERIF}`; while (g.measureText(text).width > w * 0.84) { fs -= 2; g.font = `bold ${fs}px ${SERIF}`; }
    g.fillStyle = 'rgba(20,10,20,.55)'; g.fillText(text, w / 2 + fs * 0.05, h * main + fs * 0.06); g.fillStyle = fg; g.fillText(text, w / 2, h * main);
    if (sub) { let s2 = h * 0.18; g.font = `bold ${s2}px ${SERIF}`; while (g.measureText(sub).width > w * 0.8) { s2 -= 2; g.font = `bold ${s2}px ${SERIF}`; } g.fillStyle = fg; g.fillText(sub, w / 2, h * 0.78); }
    speck(g, r, w, h, 600, '255,255,255', 0.12, 2); blot(g, r, w, h, 6, '30,20,20', 0.2, h * 0.6);
    return fin(`sg${text}${bg}${fg}${sub}${w}${h}`, c, false);
  });
}

/** POLVERE stencil board (rough wood, red painted letters, warning flame) */
export const polvereTex = () => memo('polvere', () => {
  const [c, g] = cv(1024, 384), r = RNG(44); g.fillStyle = '#c9a26a'; g.fillRect(0, 0, 1024, 384);
  for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(${120 + r() * 30},${80 + r() * 20},40,.35)`; g.fillRect(0, i * 96, 1024, 96); g.fillStyle = INKS + '.6)'; g.fillRect(0, i * 96, 1024, 3); }
  speck(g, r, 1024, 384, 2500, '60,30,10', 0.2, 2);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold 210px ${SERIF}`; g.fillStyle = 'rgba(30,10,10,.5)'; g.fillText('POLVERE', 518, 168); g.fillStyle = '#b3261e'; g.fillText('POLVERE', 512, 160);
  g.font = `bold 52px ${SERIF}`; g.fillStyle = '#2a1416'; g.fillText('— PERICOLO · NIENTE FUOCO —', 512, 320);
  g.strokeStyle = INKS + '1)'; g.lineWidth = 12; g.strokeRect(6, 6, 1012, 372);
  return fin('polvere', c, false);
});

/** barrel side: staves + iron hoops (lathe UV: u around, v up) */
export const barrelTex = (stencil = false) => memo('barrel' + stencil, () => {
  const [c, g] = cv(512, 256), r = RNG(31); for (let i = 0; i < 16; i++) { g.fillStyle = `rgb(${150 + r() * 40},${100 + r() * 25},${55 + r() * 20})`; g.fillRect(i * 32, 0, 32, 256); g.fillStyle = INKS + '.55)'; g.fillRect(i * 32, 0, 2, 256); }
  for (const y of [22, 70, 186, 234]) { g.fillStyle = '#3a3440'; g.fillRect(0, y - 9, 512, 18); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, y - 9, 512, 3); }
  if (stencil) { g.save(); g.translate(128, 128); g.font = `bold 46px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(40,10,10,.85)'; g.fillText('POLVERE', 0, 0); g.restore(); g.save(); g.translate(384, 128); g.font = `bold 60px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(40,10,10,.85)'; g.fillText('P', 0, 0); g.restore(); }
  return fin('barrel' + stencil, c, false);
});

/** rose window */
export const roseTex = () => memo('rose', () => {
  const [c, g] = cv(256, 256); g.fillStyle = '#d9c7a4'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.fillStyle = '#2a3058'; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.fill();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillStyle = ['#b3261e', '#2f6fb0', '#e8b84a'][i % 3]; g.beginPath(); g.ellipse(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66, 26, 12, a, 0, 7); g.fill(); g.strokeStyle = '#d9c7a4'; g.lineWidth = 6; g.stroke(); }
  g.fillStyle = '#e8b84a'; g.beginPath(); g.arc(128, 128, 26, 0, 7); g.fill(); g.strokeStyle = '#241726'; g.lineWidth = 6; g.stroke(); g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke(); g.beginPath(); g.arc(128, 128, 125, 0, 7); g.stroke();
  return fin('rose', c, false);
});

/** hay: dense strokes */
export const hayTex = () => memo('hay', () => {
  const [c, g] = cv(256, 256), r = RNG(14); g.fillStyle = '#d9b45a'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 900; k++) { const x = r() * 256, y = r() * 256, a = (r() - 0.5) * 0.8; g.strokeStyle = r() < 0.5 ? 'rgba(140,100,30,.5)' : 'rgba(255,240,170,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); g.stroke(); }
  return fin('hay', c);
});

/** earth cross-section strata (for the cutaway) */
export const strata = () => memo('strata', () => {
  const [c, g] = cv(512, 512), r = RNG(51); const cols = ['#8a5a3a', '#7a4a30', '#6a4030', '#8a6040', '#5a3828'];
  for (let i = 0; i < 10; i++) { g.fillStyle = cols[i % 5]; g.beginPath(); g.moveTo(0, i * 52); for (let x = 0; x <= 512; x += 32) g.lineTo(x, i * 52 + Math.sin(x * 0.02 + i) * 8); g.lineTo(512, 512); g.lineTo(0, 512); g.closePath(); g.fill(); }
  for (let k = 0; k < 120; k++) { const x = r() * 512, y = r() * 512, s = 3 + r() * 10; g.fillStyle = '#b8a080'; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill(); g.strokeStyle = INKS + '.6)'; g.lineWidth = 2; g.stroke(); }
  return fin('strata', c);
});

/** soft radial glow sprite (white, tinted by material colour) */
export const glowTex = () => memo('glow', () => {
  const [c, g] = cv(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,.75)'); gr.addColorStop(0.5, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return fin('glow', c, false);
});
/** rain streak (vertical soft line) */
export const streakTex = () => memo('streak', () => {
  const [c, g] = cv(16, 128), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,.2)');
  g.fillStyle = gr; g.fillRect(5, 0, 6, 128); return fin('streak', c, false);
});
/** splash ring */
export const ringTex = () => memo('ring', () => {
  const [c, g] = cv(128, 128); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 14; g.beginPath(); g.arc(64, 64, 40, 0, 7); g.stroke(); return fin('ring', c, false);
});

export type SkyMode = 'golden' | 'storm' | 'dawn' | 'prestorm' | 'grey' | 'rain' | 'morning';
/** painted sky dome (equirect on a sphere): gradient + layered toon clouds with drawn edges */
export const skyTex = (mode: SkyMode, sunU = 0.08, sunEl = 22) => memo('sky' + mode + sunU + sunEl, () => {
  const W = 2048, H = 1024, [c, g] = cv(W, H), r = RNG(mode === 'storm' ? 77 : mode === 'dawn' ? 41 : 23);
  const P = {
    golden: {stops: [[0, '#4e5fb8'], [0.32, '#8a8fd0'], [0.44, '#f0b48a'], [0.5, '#ffd9a0'], [0.56, '#f2b48a'], [1, '#c98a6a']], cl: ['#ffd2a8', '#f09a7a', '#b8709a'], sun: '#fff1c8'},
    storm: {stops: [[0, '#151a3a'], [0.3, '#26305e'], [0.46, '#3c4478'], [0.5, '#56608e'], [0.56, '#30365a'], [1, '#1c1c30']], cl: ['#4a5080', '#2c3058', '#1c1f3a'], sun: ''},
    prestorm: {stops: [[0, '#2a3050'], [0.3, '#4a5274'], [0.44, '#6a6a80'], [0.49, '#e8b070'], [0.52, '#c89068'], [0.56, '#585870'], [1, '#3a3848']], cl: ['#7a7c98', '#4a4c6a', '#2e3050'], sun: '#ffd8a0'},
    grey: {stops: [[0, '#7a8098'], [0.35, '#a0a4b4'], [0.5, '#c8c4c4'], [0.56, '#b0aab0'], [1, '#8a8490']], cl: ['#d8d4d8', '#a8a8b8', '#888aa0'], sun: ''},
    rain: {stops: [[0, '#4a5a80'], [0.35, '#7a88a8'], [0.5, '#a8b0c4'], [0.56, '#909ab0'], [1, '#6a7088']], cl: ['#b8c0d4', '#8a94b0', '#6a7090'], sun: ''},
    morning: {stops: [[0, '#3a7ad0'], [0.3, '#78aee8'], [0.45, '#bcdcf2'], [0.5, '#fff0d0'], [0.56, '#e8d8c0'], [1, '#c0a890']], cl: ['#ffffff', '#dfe6f4', '#b0bcd8'], sun: '#fffbe8'},
    dawn: {stops: [[0, '#6a8ad0'], [0.3, '#a8b8e8'], [0.44, '#f4c8c0'], [0.5, '#ffe2c0'], [0.56, '#e8c0b0'], [1, '#a89098']], cl: ['#fff0e8', '#f0b8b0', '#a8a0c8'], sun: '#fff4e0'},
  }[mode];
  const gr = g.createLinearGradient(0, 0, 0, H); for (const [s, col] of P.stops) gr.addColorStop(s as number, col as string); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // sun glow (golden: west, u ~ 0.25; dawn: east u ~ 0.75)
  if (P.sun) { const sx = W * sunU, sy = H * (0.5 - sunEl / 180), rg = g.createRadialGradient(sx, sy, 0, sx, sy, 420); rg.addColorStop(0, P.sun); rg.addColorStop(0.08, 'rgba(255,240,200,.9)'); rg.addColorStop(0.3, 'rgba(255,200,140,.35)'); rg.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H); g.save(); g.translate(sx < W / 2 ? W : -W, 0); g.fillStyle = rg; g.fillRect(-W, 0, 3 * W, H); g.restore();
    g.fillStyle = P.sun; g.beginPath(); g.arc(sx, sy, 26, 0, 7); g.fill(); }
  // cloud bands: each cloud = cluster of circles, shaded bottom, drawn edge
  const heavy = mode === 'storm' || mode === 'prestorm' || mode === 'grey' || mode === 'rain', nb = heavy ? 7 : 4;
  for (let b = 0; b < nb; b++) {
    const y0 = heavy ? H * (0.1 + b * 0.055) : H * (0.2 + b * 0.06), n = heavy ? 22 : 9;
    for (let k = 0; k < n; k++) {
      const cx = r() * W, cy = y0 + (r() - 0.5) * 40, wd = (heavy ? 260 : 160) * (0.6 + r()), ht = wd * 0.32;
      const lit = P.cl[0], mid = P.cl[1], dk = P.cl[2];
      for (const off of [0, -W, W]) {
        const X = cx + off; if (X < -wd || X > W + wd) continue;
        g.save(); g.beginPath();
        for (let i = 0; i < 7; i++) { const px = X - wd / 2 + (i / 6) * wd, rr = ht * (0.5 + 0.5 * Math.sin((i / 6) * Math.PI)) * (0.8 + r() * 0.4); g.moveTo(px + rr, cy); g.arc(px, cy, rr, 0, Math.PI * 2); }
        g.rect(X - wd / 2, cy, wd, ht * 0.35);
        g.fillStyle = mid; g.fill(); g.clip();
        g.fillStyle = heavy ? dk : lit; g.fillRect(X - wd, cy - ht * 2, wd * 2, ht * 1.35);
        g.fillStyle = heavy ? lit : dk; g.globalAlpha = 0.6; g.fillRect(X - wd, cy + ht * 0.05, wd * 2, ht); g.globalAlpha = 1;
        g.restore();
      }
    }
  }
  if (mode === 'storm' || mode === 'rain') { // rain curtains + low scud
    for (let k = 0; k < 40; k++) { const x = r() * W, w = 30 + r() * 80; const rg = g.createLinearGradient(0, H * 0.4, 0, H * 0.55); rg.addColorStop(0, 'rgba(120,130,190,.0)'); rg.addColorStop(0.3, 'rgba(120,130,190,.25)'); rg.addColorStop(1, 'rgba(120,130,190,0)'); g.fillStyle = rg; g.fillRect(x, H * 0.4, w, H * 0.15); }
  }
  // horizon haze
  const hz = g.createLinearGradient(0, H * 0.44, 0, H * 0.54); hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(0.6, heavy ? 'rgba(110,115,150,.45)' : 'rgba(255,230,200,.5)'); hz.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hz; g.fillRect(0, H * 0.44, W, H * 0.1);
  return fin('sky' + mode + sunU + sunEl, c, false);
});

/** wooden spire shingles (fish-scale), weathered brown; state: 'new' = fresh pale wood, 'burnt' = charred */
export const shingles = (state: 'old' | 'new' | 'burnt' = 'old') => memo('sh' + state, () => {
  const [c, g] = cv(512, 512), r = RNG(state.length * 31), base = state === 'new' ? '#d8a868' : state === 'burnt' ? '#2a2024' : '#8a5a3a';
  g.fillStyle = state === 'burnt' ? '#120c10' : '#3a2418'; g.fillRect(0, 0, 512, 512);
  const cw = 42, rh = 34;
  for (let j = -1; j < 17; j++) for (let i = -1; i < 14; i++) { const x = i * cw + (j % 2 ? cw / 2 : 0), y = j * rh, v = 0.8 + r() * 0.35;
    const cc = new THREE.Color(base).multiplyScalar(v); if (state === 'burnt' && r() < 0.25) cc.set('#6a2a14');
    g.fillStyle = '#' + cc.getHexString(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + cw, y); g.lineTo(x + cw, y + rh * 0.8); g.arc(x + cw / 2, y + rh * 0.8, cw / 2, 0, Math.PI); g.closePath(); g.fill();
    g.strokeStyle = INKS + '.6)'; g.lineWidth = 2.5; g.beginPath(); g.arc(x + cw / 2, y + rh * 0.8, cw / 2, 0, Math.PI); g.stroke();
    if (state === 'burnt' && r() < 0.15) { g.fillStyle = 'rgba(255,120,40,.7)'; g.fillRect(x + 8, y + rh * 0.9, cw - 16, 3); } }
  blot(g, r, 512, 512, 10, '20,10,10', state === 'burnt' ? 0.5 : 0.18, 120);
  return fin('sh' + state, c);
});

/** bronze bell skin with the cast inscription band FULGURA FRANGO (lathe UV: u around, v up the profile) */
export const bellTex = () => memo('bell', () => {
  const [c, g] = cv(1024, 256), r = RNG(66); const gr = g.createLinearGradient(0, 0, 1024, 0);
  for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, i % 2 ? '#d89a48' : '#a86a2a'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
  blot(g, r, 1024, 256, 30, '60,90,70', 0.25, 50);
  g.fillStyle = '#7a4a18'; for (const y of [48, 98]) g.fillRect(0, y, 1024, 5);
  g.font = `bold 46px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.scale(1, 0.62); for (const x of [170, 512, 854]) { g.fillStyle = 'rgba(40,20,5,.7)'; g.fillText('FULGURA FRANGO', x + 3, 76 / 0.62 + 3); g.fillStyle = '#ffe8a8'; g.fillText('FULGURA FRANGO', x, 73 / 0.62); } g.restore();
  g.fillStyle = '#7a4a18'; for (let x = 0; x < 1024; x += 32) { g.beginPath(); g.arc(x + 16, 128, 6, 0, 7); g.fill(); }
  return fin('bell', c, false);
});

/** powder keg side: staves, iron hoops, stencil POWDER + a lion-of-St-Mark stamp */
export const kegTex = () => memo('keg', () => {
  const [c, g] = cv(512, 256), r = RNG(32); for (let i = 0; i < 16; i++) { g.fillStyle = `rgb(${150 + r() * 40},${100 + r() * 25},${55 + r() * 20})`; g.fillRect(i * 32, 0, 32, 256); g.fillStyle = INKS + '.55)'; g.fillRect(i * 32, 0, 2, 256); }
  for (const y of [20, 62, 194, 236]) { g.fillStyle = '#3a3440'; g.fillRect(0, y - 8, 512, 16); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, y - 8, 512, 3); }
  for (const x of [128, 384]) {
    g.save(); g.translate(x, 128); g.font = `bold 44px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(30,8,8,.9)'; g.fillText('POWDER', 0, -28);
    // lion stamp: shield + winged lion silhouette
    g.strokeStyle = 'rgba(140,20,20,.95)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-26, 4); g.lineTo(26, 4); g.lineTo(26, 30); g.quadraticCurveTo(0, 58, -26, 30); g.closePath(); g.stroke();
    g.fillStyle = 'rgba(140,20,20,.95)'; g.beginPath(); g.ellipse(2, 30, 14, 7, 0, 0, 7); g.fill(); g.beginPath(); g.arc(-12, 22, 7, 0, 7); g.fill();
    g.beginPath(); g.moveTo(2, 26); g.quadraticCurveTo(10, 4, 22, 12); g.quadraticCurveTo(14, 20, 6, 30); g.fill(); for (const lx of [-6, 10]) g.fillRect(lx, 34, 3, 9);
    g.restore();
  }
  return fin('keg', c, false);
});

/** chalk on stone: tally marks + 90 TONS */
export const chalkTex = () => memo('chalk', () => {
  const [c, g] = cv(1024, 512), r = RNG(90); g.clearRect(0, 0, 1024, 512);
  g.strokeStyle = 'rgba(250,248,240,.95)'; g.lineCap = 'round'; g.lineWidth = 9;
  // (no tally marks: at screen size they read as stray arrow glyphs)
  g.font = `bold 230px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(250,248,240,.95)'; g.fillText('90 TONS', 512, 345);
  g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.5})`; g.fillRect(r() * 1024, r() * 512, 3, 3); }
  return fin('chalk', c, false);
});
