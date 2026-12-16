// LOOK (premium): tinted toon ramp for every set material + sky palettes + the constants the kits import.
// Lighting, grade and post effects per mood live in moods.ts (data) and post.ts (shaders); render/World.tsx wires them.
// API for the kits is unchanged: LOOK_RAMP, lookToon, lookColor, lookHex, lookPal, LOOK_SKY, LOOK_PREM, X, V5, Tod.
import * as THREE from 'three';

/** experiment switch kept for compatibility (always off) */
export const X = (_k: string) => false;
export const V5 = false;
export type Tod = 'day' | 'golden' | 'workshop' | 'indoor';

// ---------------------------------------------------------------------------------------------
// Tinted toon ramp: 2 bands + soft gradient, hue-shifted, not darkened.
//   shadow (0.42,0.40,0.62) violet -> mid (0.80,0.78,0.86) -> lit (1.05,0.98,0.90) warm cream.
//   Steps on N·L at 0.0 (shadow->mid, soft 0.12) and 0.38 (mid->lit, soft 0.10).
// three's toon shader samples only .r of the gradient map; the chunk patch below makes it use .rgb
// (x RAMP_K so the lit band can exceed 1.0 from an 8-bit texture). Applies to EVERY MeshToonMaterial.
// ---------------------------------------------------------------------------------------------
export const RAMP_K = 1.1;
const RAMP_SH: [number, number, number] = [0.42, 0.40, 0.62], RAMP_MID: [number, number, number] = [0.80, 0.78, 0.86], RAMP_LIT: [number, number, number] = [1.05, 0.98, 0.90];
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const LOOK_RAMP = (() => {
  const N = 256, d = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) {
    const coord = (i + 0.5) / N, ndl = coord * 2 - 1;
    const a = sstep(-0.06, 0.06, ndl), b = sstep(0.33, 0.43, ndl);
    for (let c = 0; c < 3; c++) { const v = RAMP_SH[c] + (RAMP_MID[c] - RAMP_SH[c]) * a + (RAMP_LIT[c] - RAMP_MID[c]) * b; d[i * 4 + c] = Math.round(Math.min(1, v / RAMP_K) * 255); }
    d[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
})();
// patch the shared chunk once (module load): RGB ramp instead of the red channel
THREE.ShaderChunk.gradientmap_pars_fragment = /* glsl */ `
#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return texture2D( gradientMap, coord ).rgb * ${RAMP_K.toFixed(3)};
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`;

/** default light rig (used only when no mood is active; moods.ts drives the real lights) */
export const LOOK_LIGHT = {sun: '#ffe2b8', sunI: 3.0, sunOff: [8, 9, 7] as [number, number, number], skyFill: '#6b7fe0', groundFill: '#a0614a', hemiI: 0.8, amb: '#ffffff', ambI: 0.15};

// ---------------------------------------------------------------------------------------------
// Painted skies (Town paints day + golden at load; other moods recolour the sky in post, see post.ts)
// ---------------------------------------------------------------------------------------------
type Sky = {stops: [number, string][]; cap: string; skyline: [string, string]; cloud: string; cloudShade: string; glow?: [number, string]};
const DAY: Sky = {stops: [[0, '#3f63d0'], [0.45, '#6f95e4'], [0.8, '#b9cdef'], [1, '#e9e2d6']], cap: '#3f5fcb',
  skyline: ['rgba(150,165,215,.72)', 'rgba(124,138,196,.8)'], cloud: 'rgba(250,244,236,.96)', cloudShade: 'rgba(150,150,210,.5)'};
const GOLDEN: Sky = {stops: [[0, '#4e3f98'], [0.3, '#8a5fa8'], [0.55, '#e8866a'], [0.78, '#f8b474'], [1, '#ffe2a8']], cap: '#463a92',
  skyline: ['rgba(170,110,150,.7)', 'rgba(120,80,140,.8)'], cloud: 'rgba(255,214,170,.95)', cloudShade: 'rgba(190,110,140,.55)', glow: [0.72, 'rgba(255,190,120,.55)']};
export const LOOK_SKY: Record<Tod, Sky> = {day: DAY, golden: GOLDEN, workshop: DAY, indoor: DAY};

/** colours are used as given (the grade harmonises in post) */
export const lookPal = (c: string) => c;
export const lookColor = (c: THREE.ColorRepresentation) => new THREE.Color(c);
export const lookHex = (c: string) => '#' + new THREE.Color(c).getHexString();
export const lookToon = (o: THREE.MeshToonMaterialParameters, _gloss = 0) => new THREE.MeshToonMaterial({...o, gradientMap: LOOK_RAMP});

/** ground colours + shadow-map size used by the kits */
export const LOOK_PREM = {shadow: {extent: 20, mapSize: 2048, dist: 40, far: 90}, asphalt: '#5c5e6c', sidewalk: '#b9b3a8'};
export const todAt = (_f: number): Tod => 'day';
