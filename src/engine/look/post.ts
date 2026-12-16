// LOOK post chain (pmndrs postprocessing + n8ao). Built once per canvas by render/Post.tsx; uniforms updated per frame.
//   RenderPass -> InkPass (set normals+depth, characters excluded) -> N8AO (plum AO) -> LookEffect (ink outlines, height fog,
//   sky recolour + sun glow, wet SSR sheen, rain, cold rim) -> GodRays (sun) -> DOF (close-ups) -> camera motion blur (fast moves only)
//   -> Bloom + Grade (ACES, lift/gamma/gain, sat+vibrance, contrast, key-object isolation, vignette, grain; faces skip ACES) -> SMAA.
import * as THREE from 'three';
import {Effect, EffectAttribute, BlendFunction, Pass} from 'postprocessing';

export const LAYER_SET = 0, LAYER_CHAR = 3, LAYER_FX = 5;   // ink pass sees only LAYER_SET; FX meshes (shafts, rain, sun, blobs) live on LAYER_FX

// ---------------------------------------------------------------------------------------------
// InkPass: set geometry only -> RGBA half float: view normal (rgb) + view depth / 1000 (a)
// ---------------------------------------------------------------------------------------------
const INK_VS = /* glsl */ `
#include <common>
varying vec3 vN; varying float vZ; varying vec2 vUv;
uniform mat3 uvT;
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  vN = normalize(transformedNormal); vZ = -mvPosition.z; vUv = (uvT * vec3(uv, 1.0)).xy;
}`;
const INK_FS = /* glsl */ `
varying vec3 vN; varying float vZ; varying vec2 vUv;
uniform sampler2D map; uniform float alphaTest; uniform float useMap; uniform float sky;
void main() {
  if (useMap > 0.5 && texture2D(map, vUv).a < alphaTest) discard;
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  gl_FragColor = vec4(n, (sky > 0.5 ? -1.0 : 1.0) * vZ / 10000.0);   // negative = sky backdrop object
}`;
const inkMat = (m?: THREE.Material, sky = false) => {
  const mm = m as any, useMap = !sky && !!(mm && mm.map && (mm.alphaTest > 0 || mm.transparent));
  const s = new THREE.ShaderMaterial({vertexShader: INK_VS, fragmentShader: INK_FS, side: THREE.DoubleSide,
    uniforms: {map: {value: useMap ? mm.map : null}, alphaTest: {value: useMap ? Math.max(0.3, mm.alphaTest || 0.5) : 0}, useMap: {value: useMap ? 1 : 0}, sky: {value: sky ? 1 : 0}, uvT: {value: new THREE.Matrix3()}}});
  if (useMap) { mm.map.updateMatrix(); s.uniforms.uvT.value.copy(mm.map.matrix); }
  return s;
};
export class InkPass extends Pass {
  rt: THREE.WebGLRenderTarget; base = inkMat(); skyMat = inkMat(undefined, true); cache = new WeakMap<THREE.Material, THREE.ShaderMaterial>();
  sceneRef: THREE.Scene; camRef: THREE.Camera; swaps: [THREE.Mesh, THREE.Material | THREE.Material[]][] = []; hidden: THREE.Object3D[] = [];
  constructor(scene: THREE.Scene, camera: THREE.Camera) {
    super('InkPass'); this.sceneRef = scene; this.camRef = camera; this.needsSwap = false;
    this.rt = new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter});
  }
  setSize(w: number, h: number) { this.rt.setSize(w, h); }
  pick(m: THREE.Material): THREE.Material | null {
    const mm = m as any;
    if (!m.visible || m.depthWrite === false || (m.transparent && !(mm.alphaTest > 0) && m.opacity < 0.6)) return null;
    if (mm.map && (mm.alphaTest > 0 || m.transparent)) { let s = this.cache.get(m); if (!s) { s = inkMat(m); this.cache.set(m, s); } return s; }
    return this.base;
  }
  /** sky backdrops (painted sky cylinders / caps / dome): userData.sky, or a big unfogged MeshBasicMaterial (back side or > 60 m) */
  static isSkyObj(o: any) {
    if (o.userData?.sky) return true; const m = o.material; if (!m || !m.isMeshBasicMaterial || m.fog !== false) return false;
    if (m.side === THREE.BackSide) return true;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const sc = o.scale ? Math.max(o.scale.x, o.scale.y, o.scale.z) : 1;
    return g.boundingSphere.radius * sc > 60;
  }
  render(renderer: THREE.WebGLRenderer) {
    const cam = this.camRef, mask = cam.layers.mask; cam.layers.set(LAYER_SET);
    this.swaps.length = 0; this.hidden.length = 0;
    this.sceneRef.traverseVisible((o: any) => {
      if (!o.isMesh) { if (o.isPoints || o.isSprite || o.isLine) { o.visible = false; this.hidden.push(o); } return; }
      if (Array.isArray(o.material)) { const arr = o.material.map((m: THREE.Material) => this.pick(m) ?? this.base); this.swaps.push([o, o.material]); o.material = arr; return; }
      const r = InkPass.isSkyObj(o) ? this.skyMat : this.pick(o.material); if (!r) { o.visible = false; this.hidden.push(o); return; }
      this.swaps.push([o, o.material]); o.material = r;
    });
    const bg = this.sceneRef.background, fog = this.sceneRef.fog, au = renderer.shadowMap.autoUpdate;
    this.sceneRef.background = null; this.sceneRef.fog = null; renderer.shadowMap.autoUpdate = false;
    const cc = new THREE.Color(); renderer.getClearColor(cc); const ca = renderer.getClearAlpha();
    renderer.setRenderTarget(this.rt); renderer.setClearColor(0x000000, 1); renderer.clear(true, true, false);
    renderer.render(this.sceneRef, cam);
    renderer.setClearColor(cc, ca); renderer.setRenderTarget(null);
    for (const [o, m] of this.swaps) (o as any).material = m;
    for (const o of this.hidden) o.visible = true;
    this.sceneRef.background = bg; this.sceneRef.fog = fog; renderer.shadowMap.autoUpdate = au;
    cam.layers.mask = mask;
  }
}

// ---------------------------------------------------------------------------------------------
// DepthCopyPass: composer depth -> own float RT (view z / 1000). Our effects sample THIS texture, never the composer's
// depth texture (sampling that while it is attached to the bound framebuffer = WebGL feedback loop on every other pass).
// ---------------------------------------------------------------------------------------------
export class DepthCopyPass extends Pass {
  rt: THREE.WebGLRenderTarget; mat: THREE.ShaderMaterial; quad: THREE.Mesh; sc = new THREE.Scene(); oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); camRef: THREE.PerspectiveCamera;
  constructor(camera: THREE.PerspectiveCamera) {
    super('DepthCopyPass'); this.camRef = camera; this.needsSwap = false; this.needsDepthTexture = true;
    this.rt = new THREE.WebGLRenderTarget(4, 4, {type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter});
    this.mat = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {dTex: {value: null}, near: {value: 0.05}, far: {value: 450}},
      vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `#include <packing>
        uniform highp sampler2D dTex; uniform float near; uniform float far; varying vec2 vUv;
        void main(){ float d = texture2D(dTex, vUv).r; float z = -perspectiveDepthToViewZ(d, near, far); gl_FragColor = vec4(z / 1000.0, 0.0, 0.0, 1.0); }`});
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.sc.add(this.quad);
  }
  setDepthTexture(t: THREE.Texture) { this.mat.uniforms.dTex.value = t; }
  setSize(w: number, h: number) { this.rt.setSize(w, h); }
  render(renderer: THREE.WebGLRenderer) {
    this.mat.uniforms.near.value = this.camRef.near; this.mat.uniforms.far.value = this.camRef.far;
    renderer.setRenderTarget(this.rt); renderer.render(this.sc, this.oc); renderer.setRenderTarget(null);
  }
}

// ---------------------------------------------------------------------------------------------
// shared GLSL helpers (each Effect gets its own copy; postprocessing namespaces them)
// ---------------------------------------------------------------------------------------------
const RECON = /* glsl */ `
uniform mat4 projInv; uniform mat4 camWorld; uniform vec3 camPos; uniform sampler2D tInk; uniform highp sampler2D tDepth;
float viewZAt(vec2 uv) { return texture2D(tDepth, uv).r * 1000.0; }
vec3 viewPosAt(vec2 uv) { vec4 v = projInv * vec4(uv * 2.0 - 1.0, -1.0, 1.0); vec3 d = v.xyz / v.w; return d * (viewZAt(uv) / -d.z); }
uniform float camFar;
// ink alpha: +z/10000 = set geometry, -z/10000 = sky backdrop object, 1.0 = nothing drawn (cleared)
float charMaskAt(vec2 uv, float viewDist) { float inkZ = abs(texture2D(tInk, uv).a) * 10000.0; return step(viewDist * 1.015 + 0.03, inkZ) * step(viewDist, camFar * 0.985); }
float skyMaskAt(vec2 uv, float viewDist, float ch) { float a = texture2D(tInk, uv).a; return (1.0 - ch) * max(step(a, -1e-6), step(camFar * 0.985, viewDist)); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

// ---------------------------------------------------------------------------------------------
// LookEffect: ink outlines, fog, sky, wet SSR, rain, rim (linear HDR, before tonemap)
// ---------------------------------------------------------------------------------------------
const LOOK_FS = /* glsl */ `
${RECON}
uniform float inkAmt; uniform float inkPx;
uniform vec3 fogCol; uniform float fogD; uniform float fogH; uniform float fogMax;
uniform vec3 skyTop; uniform vec3 skyHor; uniform float skyMix; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunDisc; uniform float stars; uniform float clouds;
uniform float wet; uniform float rain; uniform vec3 rimCol; uniform float rimI; uniform mat4 viewProj; uniform float t;
uniform float light; uniform vec3 lightCol; uniform vec3 tint; uniform float dbg;
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 col = inputColor.rgb;
  vec3 vp = viewPosAt(uv); float depth = 0.0; float dist = length(vp), vz = -vp.z;
  vec3 wp = (camWorld * vec4(vp, 1.0)).xyz; vec3 ray = normalize(wp - camPos);
  vec4 ink = texture2D(tInk, uv); float inkZ = abs(ink.a) * 10000.0;
  float isChar = charMaskAt(uv, vz);
  float isSky = skyMaskAt(uv, vz, isChar);
  vec3 nW = normalize((camWorld * vec4(ink.xyz, 0.0)).xyz);
  float sd = max(dot(ray, sunDir), 0.0);
  // ---- sky recolour (keeps painted structure: clouds, skyline) + clouds / stars / sun ----
  if (isSky > 0.5) {
    float e = ray.y;
    vec3 grad = mix(skyHor, skyTop, smoothstep(-0.02, 0.5, e));
    float L = lum(col), s = clamp(L / 0.45, 0.35, 1.8);
    vec3 sk = grad * mix(1.0, s, 0.55);
    vec2 cp = ray.xz / (abs(ray.y) + 0.12) * 1.3 + vec2(t * 0.05, t * 0.02);
    float cl = fbm(cp); sk = mix(sk, sk * (0.35 + 0.9 * smoothstep(0.35, 0.75, cl)), clouds);
    float st = step(0.9965, h21(floor(ray.xy / (ray.z + 1.6) * 260.0) + floor(ray.z * 40.0))) * smoothstep(0.05, 0.3, e);
    sk += vec3(0.8, 0.85, 1.0) * st * stars * 1.4;
    col = mix(col, sk, skyMix);
    col += light * lightCol * (0.5 + 1.6 * smoothstep(0.4, 0.8, cl * clouds + (1.0 - clouds) * 0.5));
    col += sunCol * (pow(sd, 400.0) * 4.0 + smoothstep(0.9993, 0.9996, sd) * 10.0) * sunDisc;
  }
  // ---- wet ground: planar SSR along the reflected ray + darkening ----
  if (wet > 0.001 && isSky < 0.5 && isChar < 0.5 && nW.y > 0.8 && dist < 120.0) {
    vec3 R = reflect(ray, vec3(0.0, 1.0, 0.0)); vec3 refl = mix(skyHor, skyTop, 0.5) * 0.35; float hit = 0.0;
    float j = h21(uv * 913.0 + t) * 0.5;
    for (int i = 0; i < 18; i++) {
      float tt = 0.12 * pow(1.32, float(i) + j);
      vec3 Q = wp + R * tt; vec4 c = viewProj * vec4(Q, 1.0); vec2 su = c.xy / c.w * 0.5 + 0.5;
      if (su.x < 0.0 || su.x > 1.0 || su.y < 0.0 || su.y > 1.0) break;
      float sz = viewZAt(su);
      if (c.w > sz + 0.02 && c.w - sz < tt * 0.7 + 0.4) { refl = texture2D(inputBuffer, su + vec2(vnoise(su * 140.0 + t * 3.0) - 0.5, 0.0) * 0.004).rgb; hit = 1.0; break; }
    }
    float fres = 0.08 + 0.92 * pow(1.0 - clamp(-ray.y, 0.0, 1.0), 4.0);
    col = col * (1.0 - 0.38 * wet) + refl * wet * fres * (0.55 + 0.45 * hit);
  }
  // ---- cold rim on sets (storm) ----
  if (rimI > 0.001 && isSky < 0.5 && isChar < 0.5) { float rim = pow(1.0 - clamp(abs(ink.z), 0.0, 1.0), 3.0); col += rimCol * rim * rimI * 0.35; }
  // ---- ink outlines on sets: depth discontinuity (Laplacian) + normal crease, colour = dark tint of the surface ----
  if (inkAmt > 0.001 && isChar < 0.5 && isSky < 0.5) {
    vec2 o = texelSize * inkPx;
    vec4 l = texture2D(tInk, uv - vec2(o.x, 0.0)), r = texture2D(tInk, uv + vec2(o.x, 0.0)), d = texture2D(tInk, uv - vec2(0.0, o.y)), u = texture2D(tInk, uv + vec2(0.0, o.y));
    float z = abs(ink.a); l.a = abs(l.a); r.a = abs(r.a); u.a = abs(u.a); d.a = abs(d.a);
    float lap = max(abs(l.a + r.a - 2.0 * z), abs(u.a + d.a - 2.0 * z)) / max(z, 1e-5);
    float dz = smoothstep(0.05, 0.12, lap);
    float dn = max(max(1.0 - dot(l.xyz, ink.xyz), 1.0 - dot(r.xyz, ink.xyz)), max(1.0 - dot(u.xyz, ink.xyz), 1.0 - dot(d.xyz, ink.xyz)));
    float en = smoothstep(0.3, 0.5, dn);
    float e = max(dz, en) * (1.0 - smoothstep(30.0, 90.0, inkZ)) * inkAmt;
    vec3 lineCol = mix(col * 0.22, vec3(0.0103, 0.0080, 0.0497), 0.3);
    col = mix(col, lineCol, e);
  }
  // ---- height fog (+ sun scatter in the haze) ----
  if (isSky < 0.5) {
    // height fog near, aerial perspective far: beyond ~80 m the haze no longer thins with height (distant hills/town take the sky colour)
    float f = (1.0 - exp(-dist * fogD)) * mix(exp(-max(wp.y - camPos.y * 0.5, 0.0) * fogH), 1.0, smoothstep(60.0, 400.0, dist) * 0.85);
    // far haze converges on the sky colour of the same ray, so ridges meet the (recoloured) sky without a pale band
    vec3 hz = mix(fogCol, mix(skyHor, skyTop, smoothstep(-0.02, 0.5, ray.y)), min(1.0, skyMix * 1.6) * smoothstep(100.0, 380.0, dist));
    vec3 fc = hz + sunCol * pow(sd, 6.0) * 0.6 * sunDisc;
    col = mix(col, fc, clamp(f, 0.0, fogMax));
    // geometry close to the far plane dissolves into the sky colour of its ray (ridges meet the sky; no clip pop)
    float ff = smoothstep(camFar * 0.55, camFar * 0.97, dist) * 0.92 * min(1.0, skyMix * 1.6);
    col = mix(col, mix(skyHor, skyTop, smoothstep(-0.02, 0.5, ray.y)) * 0.95 + sunCol * pow(sd, 6.0) * 0.5 * sunDisc, ff);
  } else {
    vec3 hz = mix(fogCol, mix(skyHor, skyTop, smoothstep(-0.02, 0.5, ray.y)), skyMix * 0.85);
    col = mix(col, hz + sunCol * pow(sd, 6.0) * 0.5 * sunDisc, skyMix * 0.35 * (1.0 - smoothstep(0.0, 0.25, ray.y)));
  }
  // ---- rain: 3 depth layers of slanted streaks, occluded by nearer geometry ----
  if (rain > 0.001) {
    float acc = 0.0;
    for (int k = 0; k < 3; k++) {
      float fk = float(k), lz = 1.2 + fk * fk * 3.5 + fk * 2.0;
      if (vz < lz) continue;
      float cols = 26.0 + fk * 22.0, rows = 4.0 + fk * 2.5;
      vec2 q = vec2((uv.x + uv.y * 0.1) * cols, uv.y * rows + t * (7.0 - fk * 1.5) + fk * 3.1);
      vec2 cell = floor(q), fq = fract(q); float h = h21(cell + fk * 17.0);
      float xx = abs(fq.x - (0.2 + 0.6 * h)); float len = 0.35 + 0.4 * h21(cell + 3.0);
      float s = (1.0 - smoothstep(0.0, 0.07 - fk * 0.015, xx)) * smoothstep(0.0, 0.1, fq.y) * (1.0 - smoothstep(len - 0.1, len, fq.y)) * step(0.35, h);
      acc += s * (0.9 - fk * 0.22);
    }
    col += acc * rain * (fogCol * 2.0 + vec3(0.32, 0.36, 0.42) + lightCol * light * 2.0);
  }
  col *= tint;
  if (dbg > 0.5) { col = dbg < 1.5 ? vec3(dist / 100.0) : dbg < 2.5 ? vec3(depth) : dbg < 3.5 ? vec3(isChar, isSky, 0.0) : ink.xyz * 0.5 + 0.5; }
  outputColor = vec4(col, inputColor.a);
}`;
type U = Record<string, THREE.Uniform<any>>;
const mkU = (o: Record<string, any>): Map<string, THREE.Uniform> => new Map(Object.entries(o).map(([k, v]) => [k, new THREE.Uniform(v)]));
export class LookEffect extends Effect {
  constructor(tInk: THREE.Texture, tDepth: THREE.Texture) {
    super('LookEffect', LOOK_FS, {attributes: EffectAttribute.CONVOLUTION, blendFunction: BlendFunction.NORMAL,
      uniforms: mkU({tInk, tDepth, projInv: new THREE.Matrix4(), camWorld: new THREE.Matrix4(), camPos: new THREE.Vector3(), viewProj: new THREE.Matrix4(),
        inkAmt: 1, inkPx: 1, camFar: 450, fogMax: 0.85, fogCol: new THREE.Color(), fogD: 0.01, fogH: 0.1, skyTop: new THREE.Color(), skyHor: new THREE.Color(), skyMix: 0,
        sunDir: new THREE.Vector3(0, 1, 0), sunCol: new THREE.Color(), sunDisc: 0, stars: 0, clouds: 0, wet: 0, rain: 0, rimCol: new THREE.Color(), rimI: 0, t: 0,
        light: 0, lightCol: new THREE.Color(), tint: new THREE.Vector3(1, 1, 1), dbg: 0})});
  }
  get u(): U { return Object.fromEntries(this.uniforms) as U; }
}

// ---------------------------------------------------------------------------------------------
// Camera motion blur: per-pixel reprojection with the camera of half a frame earlier (180° shutter).
// Strength is gated in JS: 0 below ~250 %W/s image speed, 1 above ~350 %W/s.
// ---------------------------------------------------------------------------------------------
const MB_FS = /* glsl */ `
uniform mat4 projInv; uniform mat4 camWorld; uniform mat4 prevViewProj; uniform float strength; uniform highp sampler2D tDepth;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  if (strength < 0.001) { outputColor = inputColor; return; }
  vec4 v0 = projInv * vec4(uv * 2.0 - 1.0, -1.0, 1.0); vec3 dd = v0.xyz / v0.w; vec3 vp = dd * (min(texture2D(tDepth, uv).r * 1000.0, 400.0) / -dd.z);
  vec3 wp = (camWorld * vec4(vp, 1.0)).xyz;
  vec4 pc = prevViewProj * vec4(wp, 1.0); vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  vec2 v = (uv - puv) * strength; float L = length(v); if (L > 0.12) v *= 0.12 / L;
  vec3 acc = vec3(0.0); float n = 0.0;
  for (int i = 0; i < 16; i++) { float k = float(i) / 15.0 - 0.5; acc += texture2D(inputBuffer, uv + v * k).rgb; n += 1.0; }
  outputColor = vec4(acc / n, inputColor.a);
}`;
export class MotionBlurEffect extends Effect {
  constructor(tDepth: THREE.Texture) {
    super('MotionBlurEffect', MB_FS, {attributes: EffectAttribute.CONVOLUTION,
      uniforms: mkU({tDepth, projInv: new THREE.Matrix4(), camWorld: new THREE.Matrix4(), prevViewProj: new THREE.Matrix4(), strength: 0})});
  }
  get u(): U { return Object.fromEntries(this.uniforms) as U; }
}

// ---------------------------------------------------------------------------------------------
// Grade: exposure + ACES on the set; characters (faces) skip ACES so white stays white.
// Then (display space) lift/gamma/gain, sat + vibrance, S-contrast, key-object isolation, vignette, grain, flash overlay.
// ---------------------------------------------------------------------------------------------
const GRADE_FS = /* glsl */ `
${RECON}
uniform float exposure; uniform vec3 lift; uniform vec3 gam; uniform vec3 gain; uniform float sat; uniform float vib; uniform float contrast;
uniform float vignette; uniform float grain; uniform float t;
uniform vec4 keys[4]; uniform float keyIso; uniform vec4 over; uniform vec3 shTint; uniform float warmSat;
const mat3 AIN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
const mat3 AOUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) { c *= 1.0 / 0.6; c = AIN * c; c = rrt(c); c = AOUT * c; return clamp(c, 0.0, 1.0); }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 vp = viewPosAt(uv); float dist = length(vp);
  float ch = charMaskAt(uv, -vp.z);
  vec3 c = inputColor.rgb * exposure;
  vec3 set = aces(c);
  vec3 chr = clamp(inputColor.rgb * mix(1.0, exposure, 0.5), 0.0, 1.0);
  c = mix(set, chr, ch);
  // display space
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  vec3 lf = mix(lift, lift * 0.35, ch);
  c = gain * (c + lf * (1.0 - c));
  c = pow(max(c, 0.0), 1.0 / gam);
  float l = lum(c); float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); float s = (mx - mn) / max(mx, 1e-4);
  float sk = mix(sat + vib * (1.0 - s), 1.0 + (sat - 1.0) * 0.4, ch);
  // key-object isolation (world-space spheres)
  if (keyIso > 0.001) {
    vec3 wp = (camWorld * vec4(vp, 1.0)).xyz; float k = 0.0;
    for (int i = 0; i < 4; i++) { if (keys[i].w <= 0.0) continue; k = max(k, 1.0 - smoothstep(keys[i].w * 0.75, keys[i].w, distance(wp, keys[i].xyz))); }
    k = max(k, ch * 0.6);
    sk *= mix(1.0 - 0.08 * keyIso, 1.0 + 0.10 * keyIso, k);
    c *= mix(1.0 - 0.05 * keyIso, 1.0, k);
    l = lum(c);
  }
  // tame big saturated red-orange planes (golden): pixels with hue in red..orange and high sat lose (1-warmSat) of their extra saturation
  if (warmSat < 0.999) { float wr = smoothstep(0.05, 0.25, c.r - c.b) * smoothstep(0.45, 0.8, s) * step(c.g, c.r); sk *= mix(1.0, warmSat, wr * (1.0 - ch)); }
  c = mix(vec3(l), c, sk);
  c *= mix(shTint, vec3(1.0), smoothstep(0.12, 0.6, lum(c)) * 0.7 + ch * 0.3);
  c = mix(c, clamp((c - 0.45) * contrast + 0.45, 0.0, 1.0), 1.0 - ch * 0.6);
  vec2 dv = (uv - 0.5) * vec2(1.0, 1.0); float d = length(dv) * 1.4142;
  c *= 1.0 - vignette * pow(d, 2.4);
  c += (h21(uv * 1931.7 + fract(t * 7.13)) - 0.5) * grain * 2.0;
  c = mix(c, over.rgb, over.a);
  c = pow(max(c, 0.0), vec3(2.2));
  outputColor = vec4(c, inputColor.a);
}`;
export class GradeEffect extends Effect {
  constructor(tInk: THREE.Texture, tDepth: THREE.Texture) {
    super('GradeEffect', GRADE_FS, {attributes: EffectAttribute.NONE,
      uniforms: mkU({tInk, tDepth, camFar: 450, projInv: new THREE.Matrix4(), camWorld: new THREE.Matrix4(), camPos: new THREE.Vector3(),
        exposure: 1, lift: new THREE.Vector3(), gam: new THREE.Vector3(1, 1, 1), gain: new THREE.Vector3(1, 1, 1), sat: 1, vib: 0, contrast: 1,
        vignette: 0.25, grain: 0.012, t: 0, keys: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)), keyIso: 0, over: new THREE.Vector4(1, 1, 1, 0), shTint: new THREE.Vector3(1, 1, 1), warmSat: 1})});
  }
  get u(): U { return Object.fromEntries(this.uniforms) as U; }
}
