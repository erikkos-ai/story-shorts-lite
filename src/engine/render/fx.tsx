// RENDER fx: mood lights + atmospheric meshes (sun disc for god rays, window light shafts, dust motes, practical bulbs,
// fire glow, contact shadows under characters). All FX meshes live on LAYER_FX (no ink, no AO influence on chars).
import React from 'react';
import * as THREE from 'three';
import {LAYER_FX} from '../look/post';
import {flicker, type Window} from '../look/moods';
import type {SideState} from './side';
import type {PersonP} from '../chars/rig';

const lin = (a: number[], k = 1) => new THREE.Color().setRGB(a[0] * k, a[1] * k, a[2] * k, THREE.LinearSRGBColorSpace);
const fx = (o: THREE.Object3D | null) => { if (o) { o.layers.set(LAYER_FX); o.traverse((c) => c.layers.set(LAYER_FX)); } };

const radialTex = (() => { if (typeof document === 'undefined') return null as any;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t; })();

// ---------------------------------------------------------------------------------------------
// lights
// ---------------------------------------------------------------------------------------------
export const MoodLights: React.FC<{S: SideState; hd: boolean}> = ({S, hd}) => {
  const m = S.mood, at = S.cam.anchor, target = React.useMemo(() => new THREE.Object3D(), []), moonT = React.useMemo(() => new THREE.Object3D(), []);
  target.position.set(at.x, 0, at.z); moonT.position.copy(target.position);
  const sp = S.sunDir.clone().multiplyScalar(40).add(target.position);
  const mz = (S.camAz + 180 - 75) * Math.PI / 180, md = new THREE.Vector3(Math.sin(mz) * 0.6, 0.75, Math.cos(mz) * 0.6).multiplyScalar(30).add(target.position);
  const lf = S.fx.light, lc = S.fx.lightCol, ld = new THREE.Vector3(...S.fx.lightDir).normalize().multiplyScalar(30).add(target.position);
  // point light slots (fixed count -> no shader recompiles): practicals, fires, explosion
  const slots: {p: THREE.Vector3; c: THREE.Color; i: number}[] = [];
  (S.scene.practicals ?? []).forEach((p, i) => slots.push({p: new THREE.Vector3(...p.p), c: p.col ? new THREE.Color(p.col) : lin(m.practCol), i: (p.i ?? m.practI) * (p.flicker ? flicker(S.rt, i) ** p.flicker : 1)}));
  (S.scene.fire ?? []).forEach((p, i) => slots.push({p: new THREE.Vector3(p[0], p[1] + 0.6, p[2]), c: lin(m.fireCol), i: m.fireI * flicker(S.rt * 1.3, 10 + i)}));
  while (slots.length < 4) slots.push({p: new THREE.Vector3(0, -50, 0), c: new THREE.Color(0), i: 0});
  const ba = S.fx.boomAt;
  const sh = hd ? 4096 : 2048;
  return (<>
    <primitive object={target} /><primitive object={moonT} />
    <ambientLight intensity={m.ambI * m.fillScale + lf * 0.3} color={lin(m.ambCol).lerp(lin(lc), lf > 0 ? 0.7 : 0)} />
    <hemisphereLight args={[lin(m.fillSky), lin(m.fillGround), m.fillI]} intensity={m.fillI * m.fillScale + lf * 1.4 + S.fx.boom * 1.2}
      color={lin(m.fillSky).lerp(lin(lc), Math.min(1, lf)).lerp(lin(S.fx.boomCol), Math.min(1, S.fx.boom * 0.8))} groundColor={lin(m.fillGround).lerp(lin(S.fx.boomCol), Math.min(1, S.fx.boom * 0.5))} />
    <directionalLight position={sp} target={target} intensity={m.sunI} color={lin(m.sunCol)} castShadow
      shadow-mapSize={[sh, sh]} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-camera-far={90}
      shadow-bias={-0.0005} shadow-normalBias={0.02} shadow-radius={4} />
    <directionalLight position={md} target={moonT} intensity={m.moonI * m.fillScale} color={lin(m.moonCol)} />
    <directionalLight position={ld} target={target} intensity={lf * 4} color={lin(lc)} />
    {slots.slice(0, 4).map((s, i) => <pointLight key={i} position={s.p} color={s.c} intensity={s.i} distance={0} decay={2} />)}
    <pointLight position={ba ? new THREE.Vector3(...ba) : new THREE.Vector3(0, -50, 0)} color={lin(S.fx.boomCol)} intensity={ba ? S.fx.boom * 450 : 0} distance={0} decay={2} />
  </>);
};

// ---------------------------------------------------------------------------------------------
// window light shafts: star of crossed additive planes along the light direction
// ---------------------------------------------------------------------------------------------
const shaftMat = () => new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: {col: {value: new THREE.Color()}, a: {value: 0}, t: {value: 0}},
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform vec3 col; uniform float a; uniform float t;
    void main(){ float along = vUv.y; float across = pow(sin(3.14159 * vUv.x), 1.6);
      float streak = 0.75 + 0.25 * sin(vUv.x * 37.0 + t * 0.4) * sin(vUv.x * 13.0 - t * 0.25);
      float f = pow(1.0 - along, 1.4) * smoothstep(0.0, 0.06, along) * across * streak;
      gl_FragColor = vec4(col * f * a, 1.0); }`});
const Shaft: React.FC<{w: Window; S: SideState}> = ({w, S}) => {
  const mat = React.useMemo(shaftMat, []), geo = React.useMemo(() => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), []);
  const el = Math.max(12, S.mood.sunEl) * Math.PI / 180, nIn = new THREE.Vector3(Math.sin(w.ry * Math.PI / 180), 0, Math.cos(w.ry * Math.PI / 180));
  const D = new THREE.Vector3(nIn.x * Math.cos(el), -Math.sin(el), nIn.z * Math.cos(el)).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D);
  const len = w.len ?? 6;
  mat.uniforms.col.value.copy(lin(S.mood.shaftCol)); mat.uniforms.a.value = 0.22 * S.mood.shafts; mat.uniforms.t.value = S.rt;
  const N = 5;
  return <group ref={fx} position={w.p} quaternion={q}>
    {Array.from({length: N}, (_, i) => { const th = (i / N) * Math.PI, wd = Math.hypot(w.w * Math.cos(th), w.h * Math.sin(th));
      return <mesh key={i} geometry={geo} material={mat} rotation={[0, th, 0]} scale={[wd, len, 1]} />; })}
  </group>;
};
export const Shafts: React.FC<{S: SideState}> = ({S}) => S.mood.shafts > 0.01 ? <>{(S.scene.windows ?? []).map((w, i) => <Shaft key={i} w={w} S={S} />)}</> : null;

// ---------------------------------------------------------------------------------------------
// dust motes (interior), drifting in a box around the focus point
// ---------------------------------------------------------------------------------------------
export const Dust: React.FC<{S: SideState; height: number}> = ({S, height}) => {
  const {geo, mat} = React.useMemo(() => {
    const n = 420, seed = new Float32Array(n * 3); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n * 3; i++) seed[i] = r();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: {c: {value: new THREE.Vector3()}, box: {value: new THREE.Vector3(6, 3.2, 6)}, t: {value: 0}, pxm: {value: 500}, a: {value: 0}, col: {value: new THREE.Color()}},
      vertexShader: `uniform vec3 c; uniform vec3 box; uniform float t; uniform float pxm; varying float vT;
        void main(){ vec3 s = position; vec3 d = vec3(sin(t * 0.21 + s.y * 6.3) * 0.015, t * 0.012, cos(t * 0.17 + s.x * 6.3) * 0.015);
          vec3 p = c + (fract(s + d) - 0.5) * box; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          vT = 0.5 + 0.5 * sin(t * 2.0 + s.z * 40.0); gl_PointSize = clamp(0.008 * pxm / -mv.z, 1.0, 5.0); }`,
      fragmentShader: `uniform vec3 col; uniform float a; varying float vT; void main(){ float r = length(gl_PointCoord - 0.5); float f = smoothstep(0.5, 0.1, r); gl_FragColor = vec4(col * f * a * (0.4 + 0.6 * vT), 1.0); }`});
    return {geo: g, mat: m};
  }, []);
  if (S.mood.dust < 0.01) return null;
  const c = S.scene.dustAt ? new THREE.Vector3(...S.scene.dustAt) : S.cam.anchor.clone().lerp(S.cam.p, 0.4);
  mat.uniforms.c.value.copy(c); mat.uniforms.t.value = S.rt; mat.uniforms.a.value = 0.55 * S.mood.dust;
  mat.uniforms.pxm.value = height / (2 * Math.tan(S.cam.fov * Math.PI / 360)); mat.uniforms.col.value.copy(lin(S.mood.shaftCol, 1.6));
  return <points ref={fx} geometry={geo} material={mat} frustumCulled={false} />;
};

// ---------------------------------------------------------------------------------------------
// practical bulbs + fire glow sprites
// ---------------------------------------------------------------------------------------------
const bulbGeo = new THREE.SphereGeometry(1, 16, 12);
export const Practicals: React.FC<{S: SideState}> = ({S}) => {
  const m = S.mood;
  const bulbMat = React.useMemo(() => new THREE.MeshBasicMaterial({color: '#fff', fog: false}), []);
  const glow = React.useMemo(() => new THREE.SpriteMaterial({map: radialTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false}), []);
  bulbMat.color.copy(lin(m.practCol, 6)); glow.color.copy(lin(m.fireCol, 0.9));
  return <group ref={fx}>
    {(S.scene.practicals ?? []).filter((p) => p.bulb).map((p, i) => <mesh key={i} geometry={bulbGeo} material={bulbMat} position={p.p} scale={p.bulb!} />)}
    {m.fireI > 0.01 && (S.scene.fire ?? []).map((p, i) => { const k = flicker(S.rt * 1.3, 10 + i); return <sprite key={'f' + i} material={glow} position={[p[0], p[1] + 0.5, p[2]]} scale={1.1 * k} />; })}
  </group>;
};

// ---------------------------------------------------------------------------------------------
// contact shadows under characters (always on; soft plum, no floating characters)
// ---------------------------------------------------------------------------------------------
const blobMat = (() => { if (typeof document === 'undefined') return null as any;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(30,18,44,.85)'); gr.addColorStop(0.45, 'rgba(30,18,44,.45)'); gr.addColorStop(1, 'rgba(30,18,44,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, fog: false}); })();
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export const ContactShadows: React.FC<{people: PersonP[]}> = ({people}) => <group ref={fx}>
  {people.filter((p) => !(p as any).inCar && p.p[1] < 0.08).map((p, i) => <mesh key={i} geometry={blobGeo} material={blobMat} position={[p.p[0], p.p[1] + 0.008, p.p[2]]} scale={[1.05, 1, 0.75]} />)}
</group>;
