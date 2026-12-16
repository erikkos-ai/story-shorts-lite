// STORMTOWN kit core: soft toon ramp, constant-pixel ink hulls (inverted hull, clip-space extrusion), and a merging
// Builder (one mesh + one ink hull per material, UVs projected in scaled-local space so textures keep their world size).
// Self-contained: does not touch look/draw.ts. The BASIC render has no outline pass, so the ink lives on the geometry.
import * as THREE from 'three';
import {mergeGeometries, mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {V3} from '../../core/clock';
import {LOOK_RAMP} from '../../look/look';

export const INK = '#241726';
export const NAVY = new THREE.Color('#1b1640');

/** the engine's tinted toon ramp (premium look: violet shadow / mid / warm lit; patched into every MeshToonMaterial) */
export const RAMP = LOOK_RAMP;

/** ink colour for a surface colour: local colour x 0.25 pushed 35 % toward navy (never black) */
export const inkOf = (c: THREE.ColorRepresentation) => new THREE.Color(c).multiplyScalar(0.25).lerp(NAVY, 0.35);

/** global ink width in px at 1080 w (fades to ~1 px far away) */
/** global grade on every kit toon material: desat 0..1 (diagram look = 0.2), tint multiplies */
export const GRADE = {desat: {value: 0}, tint: {value: new THREE.Color(1, 1, 1)}};
export const INK_U = {px: {value: 1.6}, far: {value: 60}};
const hullCache = new Map<string, THREE.MeshBasicMaterial>();
export function inkMat(c: THREE.ColorRepresentation, widthMul = 1) {
  const col = new THREE.Color(c), key = col.getHexString() + widthMul;
  let m = hullCache.get(key); if (m) return m;
  m = new THREE.MeshBasicMaterial({color: col, side: THREE.BackSide});
  const wm = {value: widthMul};
  m.onBeforeCompile = (s) => {
    s.uniforms.uInkPx = INK_U.px; s.uniforms.uInkFar = INK_U.far; s.uniforms.uInkMul = wm;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uInkPx; uniform float uInkFar; uniform float uInkMul;')
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4( transformed, 1.0 );
        vec3 inkN = normal;
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition; inkN = mat3( instanceMatrix ) * inkN;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        vec3 vn = normalize( normalMatrix * inkN );
        gl_Position = projectionMatrix * mvPosition;
        vec4 cn = projectionMatrix * vec4( vn, 0.0 );
        vec2 dir = length( cn.xy ) > 1e-5 ? normalize( cn.xy ) : vec2( 0.0 );
        float px = uInkPx * uInkMul * mix( 1.0, 0.42, smoothstep( 6.0, uInkFar, -mvPosition.z ) );
        gl_Position.xy += dir * px * gl_Position.w * vec2( 2.0 / 1080.0, 2.0 / 1920.0 );
        gl_Position.z += 0.00002 * gl_Position.w;`);
  };
  m.customProgramCacheKey = () => 'stormInk';
  hullCache.set(key, m); return m;
}

const hullGeo = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** position-only, welded, smooth-normal copy: the extrusion stays closed at hard corners */
export function hullOf(g: THREE.BufferGeometry) {
  let h = hullGeo.get(g); if (h) return h;
  const p = new THREE.BufferGeometry(); p.setAttribute('position', g.attributes.position.clone()); if (g.index) p.setIndex(g.index.clone());
  h = mergeVertices(p, 1e-3); h.computeVertexNormals(); hullGeo.set(g, h); return h;
}

// ---------- materials ----------
const matCache = new Map<string, THREE.MeshToonMaterial>();
export type TM = THREE.MeshToonMaterial & {userData: {ink: THREE.Color; uvm?: number}};
/** toon material. uvm = metres per texture repeat (world-scaled projected UVs); omit to keep geometry UVs */
export function toon(key: string, o: THREE.MeshToonMaterialParameters & {ink?: THREE.ColorRepresentation; uvm?: number} = {}): TM {
  let m = matCache.get(key) as TM; if (m) return m;
  const {ink, uvm, ...rest} = o;
  m = new THREE.MeshToonMaterial({gradientMap: RAMP, vertexColors: true, ...rest}) as TM;
  m.userData.ink = ink ? new THREE.Color(ink) : inkOf(o.color ?? '#ffffff'); m.userData.uvm = uvm;
  m.onBeforeCompile = (s) => { s.uniforms.uDesat = GRADE.desat; s.uniforms.uTint = GRADE.tint;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDesat; uniform vec3 uTint;')
      .replace('#include <dithering_fragment>', 'float stL = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(stL), uDesat) * uTint;\n#include <dithering_fragment>'); };
  m.customProgramCacheKey = () => 'stormToon';
  matCache.set(key, m); return m;
}
export const glow = (key: string, c: THREE.ColorRepresentation, k = 1.6) => {
  let m = matCache.get(key) as any; if (m) return m as THREE.MeshBasicMaterial;
  m = new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k)}); matCache.set(key, m); return m as THREE.MeshBasicMaterial;
};

// ---------- geometry primitives (unit) ----------
export const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  cyl24: new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
  cone: new THREE.ConeGeometry(0.5, 1, 14),
  cone4: new THREE.ConeGeometry(0.5 * Math.SQRT2, 1, 4, 1).rotateY(Math.PI / 4),
  sph: new THREE.SphereGeometry(0.5, 12, 9),
  sphLo: new THREE.IcosahedronGeometry(0.5, 1),
  /** half-cylinder (arch top), flat side down, axis along z */
  halfCyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2),
  /** triangular prism: base 1 x 1 at y=0, apex at y=1, extruded along z (gables, roofs) */
  prism: (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath(); const g = new THREE.ExtrudeGeometry(s, {depth: 1, bevelEnabled: false}); g.translate(0, 0, -0.5); return g; })(),
  plane: new THREE.PlaneGeometry(1, 1),
  torus: new THREE.TorusGeometry(0.5, 0.08, 6, 20),
  /** semicircular arch ring (radius 0.5, tube 0.08), springing at y=0, in the xy plane */
  arch: new THREE.TorusGeometry(0.5, 0.08, 6, 16, Math.PI),
  /** tapered pot / frustum (top r 0.5, bottom r 0.36) */
  pot: new THREE.CylinderGeometry(0.5, 0.36, 1, 12),
};
/** barrel: bulged lathe, height 1, max radius 0.5 */
G['barrel' as keyof typeof G] = (() => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 8; i++) { const y = i / 8; pts.push(new THREE.Vector2(0.4 + 0.1 * Math.sin(Math.PI * y), y - 0.5)); } const g = new THREE.LatheGeometry(pts, 14); const cap = (y: number, r: number) => new THREE.CircleGeometry(r, 14).rotateX(y > 0 ? -Math.PI / 2 : Math.PI / 2).translate(0, y, 0); return mergeGeometries([g.toNonIndexed(), cap(0.5, 0.4).toNonIndexed(), cap(-0.5, 0.4).toNonIndexed()])!; })() as any;
export const BARREL = (G as any).barrel as THREE.BufferGeometry;

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3();
const ni = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g.clone());

type Part = {g: THREE.BufferGeometry};
/** merging builder. Parts are grouped by material; build() returns a Group with one mesh + one ink hull per material. */
export class Builder {
  parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  noInk = new Set<THREE.Material>();
  get top() { return this.stack[this.stack.length - 1]; }
  push(p: V3, ry = 0, s = 1) { const m = new THREE.Matrix4().compose(_v.set(...p), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s, s)); this.stack.push(this.top.clone().multiply(m)); return this; }
  pushM(m: THREE.Matrix4) { this.stack.push(this.top.clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  /** add geometry g scaled by s, rotated r (euler), at p, in the current frame. col tints via vertex colour. */
  add(g: THREE.BufferGeometry, m: THREE.Material, p: V3, s: V3 = [1, 1, 1], r: V3 = [0, 0, 0], col?: THREE.ColorRepresentation, uvRot = false) {
    const c = ni(g); c.deleteAttribute('color');
    c.scale(s[0], s[1], s[2]);
    const uvm = (m as TM).userData?.uvm;
    if (uvm) {   // project UVs in scaled-local space by dominant normal axis -> texture keeps its metric size on any box
      const P = c.attributes.position, N = c.attributes.normal, uv = new Float32Array(P.count * 2);
      for (let i = 0; i < P.count; i++) {
        _n.set(N.getX(i), N.getY(i), N.getZ(i)); const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z), x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        let u: number, v: number;
        if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
        if (uvRot) { const t = u; u = v; v = -t; }
        uv[i * 2] = u / uvm; uv[i * 2 + 1] = v / uvm;
      }
      c.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    } else if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
    _m.compose(_v.set(...p), _q.setFromEuler(_e.set(r[0], r[1], r[2])), _s.set(1, 1, 1));
    c.applyMatrix4(_m); c.applyMatrix4(this.top);
    const cc = new THREE.Color(col ?? '#ffffff'), n = c.attributes.position.count, ca = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) ca.set([cc.r, cc.g, cc.b], i * 3);
    c.setAttribute('color', new THREE.BufferAttribute(ca, 3));
    for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) c.deleteAttribute(k);
    if (!this.parts.has(m)) this.parts.set(m, []);
    this.parts.get(m)!.push(c); return this;
  }
  box(m: THREE.Material, p: V3, s: V3, r?: V3, col?: THREE.ColorRepresentation, uvRot = false) { return this.add(G.box, m, p, s, r, col, uvRot); }
  cyl(m: THREE.Material, p: V3, rad: number, h: number, col?: THREE.ColorRepresentation, seg: 'cyl' | 'cyl8' | 'cyl24' = 'cyl', r?: V3) { return this.add(G[seg], m, p, [rad * 2, h, rad * 2], r, col); }
  sph(m: THREE.Material, p: V3, s: V3 | number, col?: THREE.ColorRepresentation, lo = false) { const ss: V3 = typeof s === 'number' ? [s, s, s] : s; return this.add(lo ? G.sphLo : G.sph, m, p, ss, undefined, col); }
  /** cylinder from a to b with radius rad */
  tube(m: THREE.Material, a: V3, b: V3, rad: number, col?: THREE.ColorRepresentation, sq = false) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); if (len < 1e-5) return this;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q);
    return this.add(sq ? G.box : G.cyl8, m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [rad * 2, len, rad * 2], [e.x, e.y, e.z], col);
  }
  /** polyline of tubes with joint spheres */
  line(m: THREE.Material, pts: V3[], rad: number, col?: THREE.ColorRepresentation) { for (let i = 0; i + 1 < pts.length; i++) { this.tube(m, pts[i], pts[i + 1], rad, col); if (i) this.add(G.sphLo, m, pts[i], [rad * 2, rad * 2, rad * 2], undefined, col); } return this; }
  build(opt: {ink?: boolean; shadow?: boolean; inkMul?: number} = {}) {
    const grp = new THREE.Group();
    for (const [m, gs] of this.parts) {
      const geo = mergeGeometries(gs)!; geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, m); mesh.castShadow = opt.shadow !== false && !(m as any).transparent; mesh.receiveShadow = true; mesh.frustumCulled = false;
      grp.add(mesh);
      if (opt.ink !== false && !this.noInk.has(m) && !(m as any).transparent) {
        const h = new THREE.Mesh(hullOf(geo), inkMat((m as TM).userData?.ink ?? inkOf('#888'), (opt.inkMul ?? 1) * ((m as any).userData?.inkMul ?? 1))); h.frustumCulled = false; h.raycast = () => {}; grp.add(h);
      }
    }
    return grp;
  }
}

/** deterministic rng */
export const RNG = (s: number) => () => ((s = (s * 16807 + 11) % 2147483647) / 2147483647);
/** hash noise 0..1 for (i, seed) */
export const hash = (i: number, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
/** smooth 1D value noise */
export const noise1 = (x: number, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };

/** white vertex-colour attribute (for instanced / standalone meshes that use toon() materials) */
export function withColor(g: THREE.BufferGeometry, col: THREE.ColorRepresentation = '#ffffff') {
  const c = g.clone(), n = c.attributes.position.count, a = new Float32Array(n * 3), cc = new THREE.Color(col);
  for (let i = 0; i < n; i++) a.set([cc.r, cc.g, cc.b], i * 3); c.setAttribute('color', new THREE.BufferAttribute(a, 3)); return c;
}
/** instanced mesh + optional instanced ink hull; items: position, scale, rotation, colour */
export type Inst = {p: V3; s: V3; r?: V3; c?: THREE.ColorRepresentation};
export function instanced(g: THREE.BufferGeometry, m: THREE.Material, items: Inst[], ink = true, shadow = true) {
  const grp = new THREE.Group(), gg = withColor(g), o = new THREE.Object3D(), n = Math.max(1, items.length);
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const im = new THREE.InstancedMesh(geo, mat, n); im.count = items.length;
    items.forEach((it, i) => { o.position.set(...it.p); o.scale.set(...it.s); o.rotation.set(...(it.r ?? [0, 0, 0] as V3)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (mat === m) im.setColorAt(i, new THREE.Color(it.c ?? '#fff')); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false; return im; };
  const a = mk(gg, m); a.castShadow = shadow; a.receiveShadow = true; grp.add(a);
  if (ink) grp.add(mk(hullOf(g), inkMat((m as TM).userData?.ink ?? inkOf('#888'))));
  return grp;
}
