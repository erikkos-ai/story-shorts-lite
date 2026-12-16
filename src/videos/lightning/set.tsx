// LIGHTNING set (builder): one stormtown world; per take = Atmos look, town variant, bells / rope / rod states and every
// time-driven FX (bolts, travelling current, fire, explosion, rain, smoke, drop, water). Pure functions of the frame.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import type {Tod} from '../../engine/look/look';
import {shotAt} from '../../engine/core/clock';
import {charPts} from '../../engine/camera/camera';
import {StormTown, Barn, LightningRod, Bells, BellRope, Kegs, Atmos, Rain, Bolt, boltFlash, Current, Fire, Explosion, explosionFlash, explosionLight,
  Smoke, Glint, Sunbeam, Raindrop, WaterFlow, SmokeWipe, DistantFlicker, SoilSection, HandProp, LooseRod, RUIN_SPOTS, pathAt, ruinSpots, type Look, type TownVariant} from '../../engine/kits/stormtown';
const WEDGE_A: [number, number] = [-0.52, 0.52];
import {A, PATHS, BX, SZW, ROD, BARN, BY, TOWER, SPIRE, CRYPT, CROSS, RODTIP, EXPLO, EV, ropeU1, ropeU2, rodU, dropU, sm, cl, ROPE_U_HOLE} from './geo';
import type {Stage} from './stage';
import {chalkTex, cobbles} from '../../engine/kits/stormtown/tex';
import {mats} from '../../engine/kits/stormtown/mats';
import {toon} from '../../engine/kits/stormtown/ink';
// plain wet-hemp grip: pre-register the kit's sally materials (striped barber-pole texture otherwise) as plain hemp
toon('sallytrue', {color: '#4e3c2a', ink: '#22160e'}); toon('sallyfalse', {color: '#7a6448', ink: '#2a1c10'});
/** bell skin with ONE FULGURA FRANGO centred at u = 0 (the bell's +z front): the kit's three copies overlap there and read scrambled */
let BELL_FIXED = false;
function fixBell() {
  if (BELL_FIXED) return; BELL_FIXED = true;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 1024, 0); for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, i % 2 ? '#d89a48' : '#a86a2a'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#7a4a18'; for (const y of [48, 98]) g.fillRect(0, y, 1024, 5);
  g.font = 'bold 40px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  // (no inscription: plain bronze with cast bands)
  g.fillStyle = '#7a4a18'; for (let x = 0; x < 1024; x += 32) { g.beginPath(); g.arc(x + 16, 128, 6, 0, 7); g.fill(); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.anisotropy = 4;
  const m = (mats() as any).bell as THREE.MeshToonMaterial; m.map = tx; m.needsUpdate = true;
  // twisted wet hemp for the bell rope (the kit rope reads as a smooth pole)
  const c2 = document.createElement('canvas'); c2.width = 64; c2.height = 64; const h = c2.getContext('2d')!;
  h.fillStyle = '#8a6a46'; h.fillRect(0, 0, 64, 64); h.strokeStyle = '#4a3420'; h.lineWidth = 7;
  for (let k = -64; k < 128; k += 16) { h.beginPath(); h.moveTo(k, 64); h.lineTo(k + 64, 0); h.stroke(); }
  const t2 = new THREE.CanvasTexture(c2); t2.colorSpace = THREE.SRGBColorSpace; t2.wrapS = t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(1, 30);
  for (const k of ['ropeWet', 'rope']) { const r = (mats() as any)[k] as THREE.MeshToonMaterial; if (r) { r.map = t2; r.color.set('#e8d8c0'); r.needsUpdate = true; } }
}
import {P} from './stage';
const [RX, RZ] = [8.45, -16.15];
/** the current's path when it goes through the ringer: the DRAWN rope (straight to 1.8 m, then the tail's curve) to his fists, then his body to his feet */
const RP_BODY: V3[] = [...(PATHS.rope as V3[]).slice(0, 6), [RX, 1.8, RZ], [RX, 1.4, RZ + 0.03], [RX - 0.03, 1.15, RZ + 0.09], [8.78, 0.78, -15.82], [8.83, 0.02, -15.8]];
const RP_CUM = (() => { const c = [0]; for (let i = 1; i < RP_BODY.length; i++) { const a = RP_BODY[i - 1], b = RP_BODY[i]; c.push(c[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); } return c; })();
const RP_L = RP_CUM[RP_CUM.length - 1], U_HAND = RP_CUM[8] / RP_L, U_TOP = (RP_CUM[5] + (3.7 - 2.8) / (3.7 - 1.8) * (RP_CUM[6] - RP_CUM[5])) / RP_L;
/** a continuous water rivulet along a polyline (drawn like an animator's water: one glossy ribbon with streaks running down it).
 *  head = how far along the path the water has got (0..1); the streak texture scrolls with time. */
const streakTex = (() => { let tx: THREE.CanvasTexture | null = null; return () => {
  if (tx) return tx; const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d')!;
  g.fillStyle = '#7cc4ee'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#4a92c8'; g.fillRect(0, 22, 256, 10);
  g.fillStyle = 'rgba(255,255,255,.95)'; for (const [x, w, y] of [[10, 60, 6], [100, 34, 9], [160, 70, 5], [40, 24, 13], [210, 30, 12]]) { g.beginPath(); g.ellipse(x + w / 2, y, w / 2, 2.2, 0, 0, 7); g.fill(); }
  tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return tx; }; })();
const WaterStream: React.FC<{path: V3[]; t: number; head?: number; r?: number}> = ({path, t, head = 1, r = 0.04}) => {
  const g = useMemo(() => {
    const cp = new THREE.CurvePath<THREE.Vector3>(); for (let i = 0; i < path.length - 1; i++) cp.add(new THREE.LineCurve3(new THREE.Vector3(...path[i]), new THREE.Vector3(...path[i + 1])));
    const SEG = 240, geo = new THREE.TubeGeometry(cp as any, SEG, r, 8, false), L = cp.getLength();
    const tex = streakTex().clone(); tex.needsUpdate = true; tex.repeat.set(L / 0.7, 1);
    const m = new THREE.MeshBasicMaterial({map: tex, transparent: true, opacity: 0.92, depthWrite: false});
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
    const ink = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: '#1a3a5a', side: THREE.BackSide})); ink.scale.setScalar(1); ink.frustumCulled = false;
    return {mesh, tex, geo, SEG};
  }, [path, r]);
  g.tex.offset.x = -t * 2.2;
  g.geo.setDrawRange(0, Math.floor(g.SEG * Math.min(1, Math.max(0, head))) * 8 * 6);
  return <primitive object={g.mesh} />;
};
type V3 = [number, number, number];
export const AUDIO: {voice: string | null; bed: string | null} = {voice: 'lightning/voice.wav', bed: null};
export const useSetData = () => null;
type Props = {d: any; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};

/** world point of a character's hand / head this frame */
function pt(st: Stage, who: string, f: number, cam: THREE.Vector3, vel: (THREE.Vector3 | null)[], k: 'handR' | 'handL' | 'head'): V3 | null {
  const i = st.people.findIndex((p) => p.who === who); if (i < 0) return null;
  const q = (charPts(st.people[i], f, cam, vel[i]) as any)[k] as THREE.Vector3; return [q.x, q.y, q.z];
}
const ironM = new THREE.MeshToonMaterial({color: '#2a2630'});
const copperM = new THREE.MeshToonMaterial({color: '#e08a40', emissive: new THREE.Color('#7a3a14')});
const Tube: React.FC<{a: V3; b: V3; r: number; m?: THREE.Material}> = ({a, b, r, m = ironM}) => {
  const A3 = new THREE.Vector3(...a), B3 = new THREE.Vector3(...b), d = B3.clone().sub(A3), L = d.length();
  return <mesh material={m} position={A3.clone().lerp(B3, 0.5)} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())}><cylinderGeometry args={[r, r, L, 6]} /></mesh>;
};
/** stone floor of the tower base (the kit floor reads as a pink void under the lantern) */
const floorM = (() => { const t = cobbles('#8a7a68').clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1); t.needsUpdate = true; return new THREE.MeshBasicMaterial({map: t, color: '#d8c8b4'}); })();
/** the collapse wedge: ~1/6 of the town around the church folds into rubble (only storm 3, after the blast) */
const WEDGE = (() => {
  const n = 900, g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshToonMaterial({color: '#ffffff'});
  const im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(), c = new THREE.Color(); let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const a = -0.35 + r() * 1.05 + Math.PI * 0.5, rr = 4 + Math.sqrt(r()) * 52, x = EXPLO[0] + Math.cos(a) * rr, z = EXPLO[2] + Math.sin(a) * rr, sz = 1.2 + r() * 3.2;
    o.position.set(x, sz * 0.25 + r() * 1.2, z); o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.set(sz * 1.6, sz * 0.7, sz); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, c.set(['#b85a36', '#c8b8a0', '#8a5a3a', '#d8a070', '#9a8878'][i % 5]));
  }
  im.frustumCulled = false; return im;
})();
const kegM = [new THREE.MeshToonMaterial({color: '#8a5a32'}), new THREE.MeshToonMaterial({color: '#2a2428'})];
const Keg: React.FC<{p: V3}> = ({p}) => (<group position={p}>
  <mesh material={kegM[0]}><cylinderGeometry args={[0.2, 0.2, 0.42, 12]} /></mesh>
  {[-0.14, 0.14].map((y) => <mesh key={y} material={kegM[1]} position={[0, y, 0]}><cylinderGeometry args={[0.205, 0.205, 0.04, 12]} /></mesh>)}
</group>);
/** bell swing angle (rad) at time t: swinging from t0, amplitude amp */
const swingAt = (t: number, t0: number, amp = 0.55, per = 1.6) => (t < t0 ? 0 : amp * sm(t0, t0 + 0.4, t) * Math.sin((2 * Math.PI * (t - t0)) / per));
const look = (t: number): [Look, Look?, number?] => {
  if (t < 4.656) return ['golden'];
  if (t < 8.197) return ['golden', 'prestorm', sm(5.0, 6.6, t)];
  if (t < 10.852) return t < 9.72 ? ['interior'] : ['storm'];
  if (t < 20.525) return ['prestorm'];
  if (t < 25.213) return ['storm'];
  if (t < 29.311) return ['interior'];
  if (t < 33.213) return ['fire'];
  if (t < 36.459) return ['grey'];
  if (t < 41.639) return ['interior'];
  if (t < 44.35) return ['storm'];
  if (t < 48.94) return ['dawn'];
  if (t < 52.59) return ['rain'];
  if (t < 53.45) return ['storm'];
  if (t < 56.262) return ['interior'];
  if (t < 60.656) return ['diagram'];
  if (t < 62.011) return ['rain'];
  if (t >= 64.72) return ['golden'];
  return ['morning'];
};

/** hides the town's merged gold mesh (the spire-apex ball) AND its ink hull (the next sibling) while `on` */
const HideApexGold: React.FC<{on: boolean}> = ({on}) => {
  const {scene} = useThree();
  React.useLayoutEffect(() => {
    const gold = (mats() as any).gold;
    scene.traverse((o) => {
      const im = o as THREE.InstancedMesh; if ((im as any).isInstancedMesh && im.count === 14 && (im.material as THREE.MeshBasicMaterial).color?.getHexString?.() === 'cfe8ff') { im.scale.setScalar(0.5); }   // smaller rope drips
      const me = o as THREE.Mesh; if (!(me as any).isMesh || me.material !== gold || !me.parent) return;
      me.geometry.computeBoundingSphere(); if ((me.geometry.boundingSphere?.radius ?? 0) < 5) return;   // the town's merged gold only (not the new rod's tip)
      me.visible = !on; const sib = me.parent.children[me.parent.children.indexOf(me) + 1]; if (sib && (sib as any).isMesh && (sib as THREE.Mesh).material !== gold) sib.visible = !on;
    });
  });
  return null;
};
export const SetBefore: React.FC<Props> = ({f, st, cam, vel}) => {
  fixBell();
  const t = f / 30, n = shotAt(f).name;
  const [lk, lk2, mix] = look(t);
  // ---- town variant ----
  const v: TownVariant = {};
  if (n === 'storm1' && t >= EV.strike1 + 0.03) v.towerCut = true;
  if (n === 'storm1' || n === 'storm2' || n === 'storm3' || n === 'louder') v.lit = true;
  if (n === 'laugh2' || n === 'powder') v.spire = 'burnt';
  if (n === 'standing' || n === 'priest' || (n === 'storm3' && t >= EV.boom + 0.35)) { v.aftermath = true; (v as any).wedge = WEDGE_A; }
  if (n === 'church') v.spire = 'rebuilt';
  // ---- per take FX ----
  let flash = 0, flashAt: V3 | undefined, fire: {at: V3; i: number} | undefined, lamps: V3[] | undefined, fogMul: number | undefined, shadowAt: V3 | undefined, shadowR: number | undefined;
  let swing = 0, bellGlow = 0, ropeGlow = 0, rodGlow = 0, kegs = 1, barnCut = false;
  const fx: React.ReactNode[] = [];
  const add = (x: React.ReactNode) => fx.push(<React.Fragment key={fx.length}>{x}</React.Fragment>);
  const lantern: V3 = [TOWER.x - 1.8, 2.3, TOWER.z + 0.8];
  switch (n) {
    case 'rod': case 'insult': {
      if (n === 'rod') for (const fi of [4, 28]) if (f >= fi && f < fi + 8) add(<Glint at={[ROD.x - 0.02, BY + BARN.ridgeH + 0.6, BARN.z + 0.25]} t={(f - fi) / 30} size={0.5} />);   // sparks on the two hammer blows
      if (n === 'insult') add(<DistantFlicker at={[-420, 0, -380]} t={t - 4.35} seed={4} />);
      break;
    }
    case 'bells': swing = swingAt(t, 6.8); fogMul = 0.6; shadowAt = [0, 0, -5]; shadowR = 60; break;
    case 'ringing': {
      swing = swingAt(t, 7.0); lamps = [lantern, [TOWER.x + 1.2, 2.4, TOWER.z + 2.2]];
      add(<Rain t={t} intensity={0.5} radius={3.6} at={[TOWER.x, 0, TOWER.z + 7.6]} />);
      add(<DistantFlicker at={[160, 0, -410]} t={t - 10.3} seed={7} />);
      break;
    }
    case 'anatomy': {
      const sp = st.people[0]; if (sp) { const h = pt(st, 'inventor', f, cam, vel, 'handR'); if (h) add(<HandProp kind="spade" p={[h[0] + 0.05, BY + 0.02, h[2] + 0.05]} r={[0, 0.3, -0.12]} />); }
      add(<SoilSection kind="barn" k={sm(14.7, 15.0, t)} />);
      break;
    }
    case 'mock': break;
    case 'storm1': {
      swing = swingAt(t, 21.0, 0.75, 1.3); lamps = [lantern];
      const bt = t - (EV.strike1 - 0.1);
      flash = boltFlash(bt) * (bt >= 0 ? 1 : 0); flashAt = CROSS;
      add(<Rain t={t} intensity={1} radius={26} />);
      if (bt >= 0 && bt < 0.7) add(<Bolt from={[TOWER.x + 40, 160, TOWER.z - 30]} to={CROSS} t={bt} seed={3} width={1.4} />);
      const u = ropeU1(t); if (u > 0) { add(<Current path={PATHS.rope} u={u} width={1.1} />); bellGlow = 0.9; ropeGlow = 0.3 * cl((u - 0.36) * 3); }
      break;
    }
    case 'louder': {
      lamps = [lantern, [7.6, 1.9, -15.6]];
      // warm lantern key on the faces + cool blue rim from the arch
      add(<pointLight position={[7.9, 1.8, -15.9]} color="#ffb060" intensity={2.2} distance={5} decay={1.5} />);
      add(<pointLight position={[7.2, 2.6, -13.2]} color="#7fa8ff" intensity={7} distance={6} decay={1.5} />);
      add(<Rain t={t} intensity={0.8} radius={3.6} at={[TOWER.x, 0, TOWER.z + 7.6]} />);
      const bt = t - 25.12; if (bt < 0.4) { flash = boltFlash(bt + 0.15) * 0.6; }
      // the strike arrives down the wet rope into his fists and through him to the floor (25.21-25.6), then fades
      if (t < 25.95) { const rp = RP_BODY;
        add(<Current path={rp} u={t < 25.45 ? U_HAND * sm(25.18, 25.45, t) : U_HAND + (1 - U_HAND) * sm(25.45, 25.6, t)} fade={sm(25.6, 25.75, t)} width={0.8} />); ropeGlow = 0; }   /* the glow head alone travels; the whole rope went pale before it arrived */
      if (t < 25.9 && false) { add(<Current path={PATHS.rope} u={0.953 + 0.047 * sm(25.2, 25.4, t)} fade={sm(25.45, 25.9, t)} width={1.3} />); ropeGlow = 1 - sm(25.4, 26.0, t); }
      break;
    }
    case 'storm2': {
      const camBarn = cam.x > 200;
      if (t < 32.28) add(<Rain t={t} intensity={0.9} radius={24} />);
      const b1 = t - (EV.strike2 + 0.1);
      if (b1 >= 0 && b1 < 0.7) add(<Bolt from={[TOWER.x + 6, 120, TOWER.z + 10]} to={[TOWER.x, SPIRE.top - 1.5, TOWER.z]} t={b1} seed={11} width={1.6} />);
      if (!camBarn) { flash = Math.max(0, boltFlash(b1)) * (b1 >= 0 ? 1 : 0); flashAt = CROSS; }
      if (t > EV.smoke2) add(<Smoke at={[TOWER.x, SPIRE.base + 2, TOWER.z]} t={t - EV.smoke2} scale={1.1} dark={0.8} n={30} seed={3} />);
      if (t > EV.fire2 - 0.05) { const k = sm(EV.fire2 - 0.05, EV.fire2 + 0.4, t); add(<Fire at={[TOWER.x, SPIRE.base + 1.0, TOWER.z]} t={t} size={1.2 + 3.3 * k} />); fire = {at: [TOWER.x, SPIRE.base + 3, TOWER.z + 3], i: 40 * k}; }
      const b2 = t - (EV.rodStrike2 - 0.1);
      if (b2 >= 0 && b2 < 0.7) add(<Bolt from={[ROD.x + 22, BY + 150, BARN.z - 30]} to={RODTIP} t={b2} seed={8} width={1.2} />);
      if (camBarn && b2 >= 0) { flash = boltFlash(b2); flashAt = RODTIP; }
      if (b2 >= 0.1) { const u = cl((b2 - 0.1) / 0.27); add(<Current path={PATHS.rod} u={u} fade={sm(0.6, 1.2, b2)} width={1.1} />); rodGlow = 1 - sm(0.4, 1.2, b2); if (b2 > 0.36) add(<Glint at={A.wireDirt} t={b2 - 0.36} size={0.9} />); }
      if (camBarn) { lamps = [[BX - 1.2, BY + 2.4, BARN.z]]; }
      break;
    }
    case 'laugh2': add(<Smoke at={[TOWER.x, SPIRE.base + 1, TOWER.z]} t={t + 4} scale={1.2} dark={0.75} n={32} seed={5} />); fogMul = 0.8; break;
    case 'powder': {
      lamps = [[-3, -0.6, -29.5], [-3, -0.6, -25.25], [-3, -0.6, -23], [1.6, 0.4, -21.5]]; fogMul = 0.15; shadowAt = [-3, -2, -26]; shadowR = 12;
      kegs = t < 39.15 ? 0.1 : t < 39.57 ? 0.42 : t < 40.3 ? 0.72 : 1;   // time-lapse: the stack only grows on the jump cuts (powder2/3/4)
      if (false) for (const w of ['townB', 'townD', 'townE']) { const a = pt(st, w, f, cam, vel, 'handR'), b = pt(st, w, f, cam, vel, 'handL'); if (a && b) add(<Keg p={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.18, (a[2] + b[2]) / 2]} />); }
      add(<mesh position={[CRYPT.x0 + 0.07, -0.12, -26.3]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[2.6, 1.3]} /><meshBasicMaterial map={chalkTex()} transparent toneMapped={false} /></mesh>);
      add(<mesh position={[-0.9, -1.25, CRYPT.z0 + 0.55]}><planeGeometry args={[2.2, 1.1]} /><meshBasicMaterial map={chalkTex()} transparent toneMapped={false} /></mesh>);
      for (const [tb, x, z] of [[37.85, -1.61, -25.48], [38.45, -2.09, -26.98], [38.95, -1.0, -27.4]]) if (t >= tb) add(<Keg p={[x + 0.4, CRYPT.floor + 0.21, z - 0.3]} />);   // each carrier sets his keg down beside him
      break;
    }
    case 'storm3': {
      add(<Rain t={t} intensity={0.35} radius={14} />);
      const b3 = t - (EV.spire3 - 0.1);
      if (b3 >= 0 && b3 < 0.7) add(<Bolt from={[CROSS[0] - 20, 150, CROSS[2] - 50]} to={CROSS} t={b3} seed={21} width={1.6} />);
      flash = b3 >= 0 ? boltFlash(b3) : 0; flashAt = CROSS;
      const et = t - EV.boom; if (et >= 0) {
        // the powder cellar goes up: a fireball from the church base + an irregular smoke column (no white dome)
        const k = sm(0, 0.35, et);
        add(<Fire at={[EXPLO[0], 1, EXPLO[2]]} t={t} size={4 + 20 * k * (1 - 0.35 * sm(0.8, 2.2, et))} seed={7} />);
        add(<Smoke at={[EXPLO[0], 6, EXPLO[2]]} t={et * 1.6 + 1} scale={4.5 * sm(0, 0.8, et) + 0.5} dark={0.75} rise={3.0} drift={[0.6, 0, 0.2]} n={44} seed={13} />);
        fire = {at: [CHURCH_X(), 10, -23], i: explosionLight(et)};

      }
      shadowAt = [10, 0, -15]; shadowR = 60; fogMul = 0.6;
      break;
    }
    case 'standing': {
      if (t > 47.3) add(<Sunbeam from={[ROD.x - 40, BY + 45, BARN.z + 14]} to={[ROD.x, ROD.tip - 1.0, BARN.z]} width={3} opacity={0.6 * sm(47.3, 47.8, t)} color="#ffd9a0" />);
      ruinSpots(WEDGE_A).filter((_, i) => i % 4 === 0).slice(0, 14).forEach((p, i) => add(<Smoke at={p} t={t + i} scale={1.4} dark={0.5} n={20} seed={i + 3} />));
      add(<Smoke at={EXPLO} t={t + 8} scale={5} dark={0.6} n={36} seed={2} />);
      add(<Glint at={RODTIP} t={t - 48.0} size={2.6} />);
      break;
    }
    case 'lazy': {
      // "lightning is lazy": the leader creeps down out of the cloud, branches groping for the easiest way (49.9-51.6, slow),
      // finds the rod tip on "path" -> return stroke, and the glow runs down the wire into the dirt on "ground" (52.23)
      add(<Rain t={t} intensity={0.5} radius={22} />);
      const L0 = 49.9, LS = 51.62, bt = t < LS ? 0.099 * cl((t - L0) / (LS - L0)) : 0.1 + (t - LS);
      if (t >= L0 && bt < 0.75) add(<Bolt from={[ROD.x - 3, BY + 42, BARN.z - 14]} to={[ROD.x, ROD.tip - 0.25, BARN.z]} t={bt} seed={17} width={1.0} branches={10} />);
      if (t >= LS && t < LS + 0.5) add(<Glint at={RODTIP} t={t - LS} size={2.2} />);   // contact flash on the rod tip
      if (t >= LS) { flash = boltFlash(t - LS + 0.1); flashAt = RODTIP; }
      const u = cl((t - LS - 0.05) / 0.55); if (u > 0) { add(<Current path={PATHS.rod} u={u} fade={sm(52.6, 53.0, t)} width={1.0} />); rodGlow = 1 - sm(52.2, 52.8, t); }
      if (t > 52.2) add(<Glint at={A.wireDirt} t={t - 52.2} size={0.9} />);
      break;
    }
    case 'rope': {
      swing = 0.25; lamps = [lantern]; if (t > 54.85 && t < 55.3) flash = 0.25;
      const bt = (t - 52.8) * 0.5; if (bt >= 0 && bt < 0.7) add(<Bolt from={[TOWER.x + 40, 160, TOWER.z - 30]} to={CROSS} t={bt} seed={3} width={1.4} />);
      const rp = t >= 53.45 ? RP_BODY : PATHS.rope;
      // rope2 re-routes the path through his fists, so remap the glow: it must ARRIVE at his fists (index 7) exactly at 54.9, when the shock starts
      const cum = (pp: V3[]) => { const c = [0]; for (let i = 1; i < pp.length; i++) c.push(c[i - 1] + Math.hypot(pp[i][0] - pp[i - 1][0], pp[i][1] - pp[i - 1][1], pp[i][2] - pp[i - 1][2])); return c; };
      void cum;   /* rope2 opens with the glow already in frame (y 2.8; the ceiling hole is above frame) and it slides steadily down to his fists, arriving at 54.9 */
      const u = t < 53.45 ? ropeU2(t) : t < 54.9 ? U_TOP + (U_HAND - U_TOP) * Math.pow(cl((t - 53.45) / 1.45), 1.15) : U_HAND + (1 - U_HAND) * sm(54.9, 55.5, t);   // rope2: down the rope, through his fists and body to his feet
      if (u > 0) { add(<Current path={rp} u={u} width={0.55} />); bellGlow = 0; ropeGlow = 0; }   // no bell glow: it washed the bronze out white
      break;
    }
    case 'rodslide': {
      barnCut = t > 59.3; lamps = [[A.barnInside[0] + 0.6, BY + 0.9, A.barnInside[2] + 0.5]];
      const bt = (t - 56.29) * 0.6; if (bt >= 0 && bt < 0.7) add(<Bolt from={[ROD.x + 8, ROD.tip + 70, BARN.z - 10]} to={RODTIP} t={bt} seed={12} width={0.8} />);
      if (bt >= 0.1 && bt < 0.4) { flash = boltFlash(bt) * 0.7; flashAt = RODTIP; }
      const u = rodU(t); if (u > 0) { add(<Current path={PATHS.rod} u={u} roots={6} rootGrow={sm(59.1, 60.3, t)} rootNormal={[1, 0, 0]} width={0.6} />); rodGlow = 0.35; }
      add(<SoilSection kind="barn" k={sm(58.75, 59.1, t)} />);
      add(<HandProp kind="candle" p={[A.barnInside[0] + 0.6, BY + 0.55, A.barnInside[2] + 0.45]} s={1.4} />);
      break;
    }
    case 'gutter': {
      add(<Rain t={t} intensity={0.6} radius={10} />);
      add(<WaterStream path={PATHS.gutter as V3[]} t={t} />); add(<WaterFlow path={PATHS.gutter.slice(5)} t={t} rate={0.02} />);
      add(<Current path={PATHS.rod.slice(8)} u={((t - 60.4) / 1.1) % 1.2} width={0.8} />); rodGlow = 0.35;
      break;
    }
    case 'priest': {
      add(<Smoke at={EXPLO} t={t + 20} scale={4} dark={0.35} n={24} seed={9} />);
      const ip = pt(st, 'inventor', f, cam, vel, 'handR'); void ip;
      break;
    }
    case 'church': {
      if (t > 66.05) swing = 0.16 * Math.sin((t - 66.05) * 5.2) * Math.exp(-(t - 66.05) * 0.9);   // the bell swings once on the bell sting: the church rings for its new rod
      // the new rod stands on the belfry cornice at the front-left corner, beside the spire (never over the cross); clamped to the
      // corner pinnacle; its copper wire runs over the cornice edge and straight down the tower's front-left corner to the ground
      const hs = TOWER.s / 2, rb: V3 = [TOWER.x - hs + 0.45, SPIRE.base, TOWER.z + hs + 0.45], cx = TOWER.x - hs - 0.14, cz = TOWER.z + hs + 0.14;
      add(<LooseRod p={rb} len={5.6} k={3.6} />);
      if (t > 65.25) add(<Glint at={[rb[0], rb[1] + 6.2, rb[2]]} t={t - 65.25} size={2.6} />);   // the same glint the barn rod got on "stick"
      for (const y of [0.25, 1.4]) add(<Tube a={[rb[0], SPIRE.base + y, rb[2]]} b={[TOWER.x - hs + 0.3, SPIRE.base + y, TOWER.z + hs - 0.3]} r={0.05} />);
      add(<Tube a={[rb[0], SPIRE.base + 0.06, rb[2]]} b={[cx, SPIRE.base - 0.1, cz]} r={0.17} m={copperM} />);
      add(<Tube a={[cx, SPIRE.base - 0.1, cz]} b={[cx, 0.05, cz]} r={0.18} m={copperM} />);
      for (let y = SPIRE.base - 1.2; y > 1; y -= 2.4) add(<Tube a={[cx + 0.3, y, cz + 0.3]} b={[cx - 0.06, y, cz - 0.06]} r={0.07} />);   // iron standoff brackets holding the wire off the stone: reads as a fitted conductor, not corner trim
      break;
    }
  }
  const lit = useMemo(() => 0, []); void lit;
  return (<>
    <Atmos look={lk} look2={lk2} mix={mix} t={t} flash={flash} flashAt={flashAt} fireLight={fire} lamps={lamps} fogMul={fogMul} shadowAt={shadowAt} shadowR={shadowR} />
    <StormTown {...v} />
    <HideApexGold on={n === 'church'} />
    <Barn cut={barnCut} yard={!(n === 'anatomy' || n === 'lazy' || n === 'rodslide' || n === 'gutter')} />
    <LightningRod glow={rodGlow} />
    {!v.aftermath && <Bells swing={swing} glow={bellGlow} />}
    {!v.aftermath && <BellRope wet={t > 20.4} glow={ropeGlow} t={t} pull={n === 'ringing' || n === 'storm1' ? 0.5 + 0.5 * Math.sin(t * 4) : 0} />}
    {false && <mesh material={floorM} position={[TOWER.x, 0.2, TOWER.z + 1.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[4.6, 4.4]} /></mesh>}
    <Kegs fill={n === 'powder' ? kegs : n === 'storm3' ? 1 : 0} />
    {fx}
  </>);
};
const CHURCH_X = () => EXPLO[0];
export const SetAfter: React.FC<Props> = () => null;
void BX; void SZW; void ROD;
