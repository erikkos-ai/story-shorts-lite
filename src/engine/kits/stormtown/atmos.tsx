// STORMTOWN atmosphere: painted sky dome, height-faded fog, the light rig per LOOK (golden, prestorm, storm-night,
// night-fire, grey-morning, dawn-smoke, rain-day, morning-gold, diagram), a 3D rolling cloud deck, lightning flash light.
// It TAKES OVER the render's basic lights (sets their intensity to 0) so every shot uses this rig. Deterministic per frame.
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {skyTex, type SkyMode} from './tex';
import {toon, GRADE, RNG, noise1} from './ink';
import {mats} from './mats';
import type {V3} from '../../core/clock';

export type Look = 'golden' | 'prestorm' | 'storm' | 'fire' | 'grey' | 'dawn' | 'rain' | 'morning' | 'diagram' | 'interior';
type L = {sky: SkyMode; sunDir: V3; sun: string; sunI: number; hemiS: string; hemiG: string; hemiI: number; ambI: number; fog: string; fogD: number; lamps: number; clouds: number; cloudCol: [string, string]; desat?: number; tint?: string};
const n = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
/** the looks. sunDir points FROM the scene TOWARD the sun. Golden sun = low in the west-south-west (3/4 back for shots looking west/up the street east is front-lit) */
export const LOOKS: Record<Look, L> = {
  golden: {sky: 'golden', sunDir: n([-1, 0.42, 0.55]), sun: '#ffc88a', sunI: 3.2, hemiS: '#7a8ae8', hemiG: '#b0704a', hemiI: 1.5, ambI: 0.2, fog: '#f0b890', fogD: 0.0021, lamps: 0.15, clouds: 0.25, cloudCol: ['#ffd8b8', '#8a6a9a']},
  prestorm: {sky: 'prestorm', sunDir: n([-1, 0.3, 0.4]), sun: '#ffc890', sunI: 1.5, hemiS: '#5a68a8', hemiG: '#6a5050', hemiI: 1.1, ambI: 0.12, fog: '#6a6a80', fogD: 0.0035, lamps: 0.3, clouds: 0.85, cloudCol: ['#8a8ca8', '#3a3c5a']},
  storm: {sky: 'storm', sunDir: n([0.4, 0.8, 0.5]), sun: '#8a98ff', sunI: 1.3, hemiS: '#5a6ae0', hemiG: '#2a2040', hemiI: 1.5, ambI: 0.2, fog: '#252c62', fogD: 0.0042, lamps: 1, clouds: 1, cloudCol: ['#4c5288', '#1c1f3e']},
  fire: {sky: 'storm', sunDir: n([0.4, 0.8, 0.5]), sun: '#8a98ff', sunI: 1.0, hemiS: '#5a6ae0', hemiG: '#5a2a20', hemiI: 1.4, ambI: 0.18, fog: '#30285a', fogD: 0.004, lamps: 1, clouds: 1, cloudCol: ['#6a4a70', '#1c1f3e']},
  grey: {sky: 'grey', sunDir: n([0.3, 0.9, 0.4]), sun: '#e8e8f0', sunI: 1.4, hemiS: '#9aa4c8', hemiG: '#7a6a68', hemiI: 1.3, ambI: 0.2, fog: '#b8b8c4', fogD: 0.004, lamps: 0.2, clouds: 0.7, cloudCol: ['#d0d0dc', '#8a8aa0'], desat: 0.18},
  dawn: {sky: 'dawn', sunDir: n([1, 0.25, 0.35]), sun: '#ffc9a0', sunI: 2.4, hemiS: '#8a98d8', hemiG: '#a07a6a', hemiI: 1.1, ambI: 0.15, fog: '#e8c4b0', fogD: 0.0035, lamps: 0.2, clouds: 0.4, cloudCol: ['#ffe8d8', '#a090b8']},
  rain: {sky: 'rain', sunDir: n([0.2, 0.9, 0.5]), sun: '#d8e0ff', sunI: 1.3, hemiS: '#8a9ad8', hemiG: '#6a6070', hemiI: 1.35, ambI: 0.2, fog: '#8a94b0', fogD: 0.005, lamps: 0.6, clouds: 0.6, cloudCol: ['#b8c0d4', '#6a7090']},
  morning: {sky: 'morning', sunDir: n([0.9, 0.55, 0.6]), sun: '#ffe8c0', sunI: 3.0, hemiS: '#7a9ae8', hemiG: '#a8785a', hemiI: 0.95, ambI: 0.12, fog: '#d8e4f0', fogD: 0.002, lamps: 0, clouds: 0.2, cloudCol: ['#ffffff', '#b0bcd8']},
  diagram: {sky: 'storm', sunDir: n([0.4, 0.8, 0.5]), sun: '#8a98ff', sunI: 1.4, hemiS: '#6a78e8', hemiG: '#3a3050', hemiI: 1.7, ambI: 0.3, fog: '#252c62', fogD: 0.004, lamps: 0.6, clouds: 1, cloudCol: ['#4c5288', '#1c1f3e'], desat: 0.2},
  interior: {sky: 'storm', sunDir: n([0.4, 0.8, 0.5]), sun: '#8a98ff', sunI: 0.6, hemiS: '#6a6ac0', hemiG: '#4a3040', hemiI: 1.1, ambI: 0.2, fog: '#252c62', fogD: 0.003, lamps: 1, clouds: 1, cloudCol: ['#4c5288', '#1c1f3e']},
};
const C = (s: string) => new THREE.Color(s);
const SUNU = (d: V3) => { const phi = Math.atan2(d[2], -d[0]); return ((phi / (2 * Math.PI)) % 1 + 1) % 1; };
const SUNEL = (d: V3) => (Math.asin(d[1]) * 180) / Math.PI;

export type AtmosP = {
  look: Look; look2?: Look; mix?: number;     // cross-fade look -> look2 by mix (e.g. golden -> prestorm while clouds swallow the sun)
  t?: number;                                 // seconds (cloud drift)
  flash?: number;                             // 0..1 lightning flash (cold white light + sky lift)
  flashAt?: V3;                               // where the strike is (flash light comes from above it)
  fireLight?: {at: V3; i: number};            // orange relight (explosion / burning spire)
  shadowAt?: V3; shadowR?: number;            // shadow frustum centre / half size (default: 28 m ahead of the camera, 45 m)
  clouds?: number;                            // override the 3D cloud deck amount (0..1)
  cloudAt?: V3;                               // centre of the cloud deck (default above the camera's view)
  rig?: boolean;                              // true = this component owns light/fog/sky (BASIC render). false (default) = premium render owns them via MOODS; Atmos adds only the painted dome, the 3D cloud deck, practical lamps, fire light and strike flash light
  takeover?: boolean;                         // with rig: zero the render's own lights (default true)
  fogMul?: number;                            // scale the fog density (aerials ~0.35, interiors 0)
  lamps?: V3[];                               // up to 6 warm practical point lights (lanterns, candle) for interiors / night
};
/** practical lantern glass + lit windows follow the look (call-free: Atmos sets them) */
export const Atmos: React.FC<AtmosP> = (P) => {
  const {scene, camera, gl} = useThree();
  const a = LOOKS[P.look], b = LOOKS[P.look2 ?? P.look], k = P.mix ?? 0, fl = Math.min(1, P.flash ?? 0);
  const mixC = (x: string, y: string) => C(x).lerp(C(y), k);
  const mixN = (x: number, y: number) => x + (y - x) * k;
  const own = !!P.rig;
  const rig = useMemo(() => {
    const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; (sun.shadow as any).radius = 3;
    const hemi = new THREE.HemisphereLight(), amb = new THREE.AmbientLight(), flash = new THREE.DirectionalLight(), fire = new THREE.PointLight('#ff8a3a', 0, 0, 1.4);
    const lamps = Array.from({length: 6}, () => new THREE.PointLight('#ffb35c', 0, 14, 1.6));
    const g = new THREE.Group(); g.add(sun, sun.target, hemi, amb, flash, flash.target, fire, ...lamps); g.traverse((o) => (o.userData.storm = true));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), new THREE.MeshBasicMaterial({side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false}));
    const dome2 = new THREE.Mesh(new THREE.SphereGeometry(1990, 48, 24), new THREE.MeshBasicMaterial({side: THREE.BackSide, fog: false, depthWrite: false, transparent: true, toneMapped: false}));
    dome.renderOrder = -10; dome2.renderOrder = -9; dome.frustumCulled = dome2.frustumCulled = false;
    return {g, sun, hemi, amb, flash, fire, dome, dome2, lamps};
  }, []);
  // sky
  const dm = rig.dome.material as THREE.MeshBasicMaterial, dm2 = rig.dome2.material as THREE.MeshBasicMaterial;
  dm.map = skyTex(a.sky, SUNU(a.sunDir), SUNEL(a.sunDir)); dm.color.setScalar(1 + fl * 0.5); dm.needsUpdate = true;
  rig.dome2.visible = !!P.look2 && k > 0.001; dm2.map = skyTex(b.sky, SUNU(b.sunDir), SUNEL(b.sunDir)); dm2.opacity = k; dm2.color.setScalar(1 + fl * 0.5); dm2.needsUpdate = true;
  rig.dome.position.copy(camera.position); rig.dome2.position.copy(camera.position);
  rig.dome.rotation.y = rig.dome2.rotation.y = (P.t ?? 0) * 0.002;
  // lights
  const sd = new THREE.Vector3(...a.sunDir).lerp(new THREE.Vector3(...b.sunDir), k).normalize();
  const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
  const focus = P.shadowAt ? new THREE.Vector3(...P.shadowAt) : camera.position.clone().addScaledVector(fwd, 28), R = P.shadowR ?? 45;
  rig.sun.color.copy(mixC(a.sun, b.sun)); rig.sun.intensity = own ? mixN(a.sunI, b.sunI) : 0; rig.sun.castShadow = own;
  rig.sun.position.copy(focus).addScaledVector(sd, 150); rig.sun.target.position.copy(focus);
  const sc = rig.sun.shadow.camera as THREE.OrthographicCamera; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 1; sc.far = 400; sc.updateProjectionMatrix();
  rig.hemi.color.copy(mixC(a.hemiS, b.hemiS)); rig.hemi.groundColor.copy(mixC(a.hemiG, b.hemiG)); rig.hemi.intensity = own ? mixN(a.hemiI, b.hemiI) + fl * 1.2 : 0;
  rig.amb.intensity = own ? mixN(a.ambI, b.ambI) + fl * 0.3 : 0; rig.amb.color.set('#c8c0ff');
  const fa = P.flashAt ? new THREE.Vector3(...P.flashAt) : focus;
  rig.flash.color.set('#dfe8ff'); rig.flash.intensity = fl * (own ? 5.5 : 3); rig.flash.position.copy(fa).add(new THREE.Vector3(10, 120, 30)); rig.flash.target.position.copy(fa);
  rig.lamps.forEach((l, i) => { const p = P.lamps?.[i]; l.intensity = p ? 9 : 0; if (p) l.position.set(...p); });
  if (P.fireLight) { rig.fire.position.set(...P.fireLight.at); rig.fire.intensity = P.fireLight.i; } else rig.fire.intensity = 0;
  // grade + practicals
  const des = own ? mixN(a.desat ?? 0, b.desat ?? 0) : 0; GRADE.desat.value = des;
  const lamp = mixN(a.lamps, b.lamps), m = mats();
  (m.lampGlass as THREE.MeshBasicMaterial).color.set('#ffd890').multiplyScalar(0.75 + lamp * 1.1).lerp(C('#b8a070'), (1 - lamp) * 0.6);
  (m.winLit as THREE.MeshBasicMaterial).color.setScalar(0.4 + lamp * 0.8);
  (m.win as THREE.MeshBasicMaterial).color.copy(mixC(a.hemiS, b.hemiS)).lerp(C('#ffffff'), 0.55).multiplyScalar(0.8 + fl * 0.6);
  const fogC = mixC(a.fog, b.fog).lerp(C('#8090d0'), fl * 0.35), fogD = mixN(a.fogD, b.fogD) * (P.fogMul ?? 1);
  useLayoutEffect(() => {
    if (!own) return;
    if (!(scene.fog instanceof THREE.FogExp2)) scene.fog = new THREE.FogExp2(fogC.getHex(), fogD);
    (scene.fog as THREE.FogExp2).color.copy(fogC); (scene.fog as THREE.FogExp2).density = fogD;
    scene.background = fogC.clone();
    const cam = camera as THREE.PerspectiveCamera; if (cam.far < 2400) { cam.far = 2600; cam.updateProjectionMatrix(); }
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    if (P.takeover !== false) scene.traverse((o) => { const l = o as THREE.Light; if ((l as any).isLight && !o.userData.storm) l.intensity = 0; });
  });
  const cl = P.clouds ?? mixN(a.clouds, b.clouds);
  return (<>
    <primitive object={rig.g} />
    <primitive object={rig.dome} /><primitive object={rig.dome2} />
    {cl > 0.02 && <CloudDeck amount={cl} t={P.t ?? 0} col={[mixC(a.cloudCol[0], b.cloudCol[0]), mixC(a.cloudCol[1], b.cloudCol[1])]} at={P.cloudAt} flash={fl} />}
  </>);
};

/** rolling 3D cloud deck: clusters of toon puffs 70-130 m up, drifting + rolling; amount 0..1 = coverage */
export const CloudDeck: React.FC<{amount: number; t: number; col: [THREE.Color, THREE.Color]; at?: V3; flash?: number}> = ({amount, t, col, at, flash = 0}) => {
  const {camera} = useThree();
  const N = 90, P = 9;
  const data = useMemo(() => { const r = RNG(808); return Array.from({length: N}, () => ({x: (r() - 0.5) * 900, z: (r() - 0.5) * 900, y: 75 + r() * 60, s: 18 + r() * 26, puffs: Array.from({length: P}, () => [(r() - 0.5) * 1.6, (r() - 0.2) * 0.5, (r() - 0.5) * 1.0, 0.5 + r() * 0.6] as [number, number, number, number]), ph: r() * 10, th: r()})); }, []);
  const im = useMemo(() => { const mat = toon('cloud', {color: '#ffffff', ink: '#1c1f3e'}); const g = new THREE.IcosahedronGeometry(0.5, 4); const c = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.InstancedMesh(g, mat, N * P); m.frustumCulled = false; m.castShadow = false; return m; }, []);
  const cx = at ? at[0] : camera.position.x, cz = at ? at[2] : camera.position.z, o = new THREE.Object3D(), cc = new THREE.Color(), base = Math.max(0, camera.position.y + 45 - 75);
  let i = 0;
  data.forEach((d, j) => {
    if (d.th > amount) return;
    const x = ((d.x + t * 6 - cx + 450) % 900 + 900) % 900 - 450 + cx, z = d.z + cz;
    d.puffs.forEach((p, q) => { const roll = Math.sin(t * 0.35 + d.ph + q) * 0.08; o.position.set(x + p[0] * d.s, d.y + base + p[1] * d.s + roll * d.s, z + p[2] * d.s); const s = d.s * p[3] * (0.9 + 0.1 * noise1(t * 0.2 + q, j)); o.scale.set(s * 1.3, s * 0.75, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      cc.copy(col[1]).lerp(col[0], 0.35 + 0.65 * (p[1] + 0.2) / 0.7).lerp(new THREE.Color('#e8f0ff'), flash * 0.6); im.setColorAt(i, cc); i++; });
  });
  im.count = i; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  return <primitive object={im} />;
};
