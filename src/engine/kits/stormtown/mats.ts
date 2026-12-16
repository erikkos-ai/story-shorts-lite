// STORMTOWN materials (built once). Tinted per part via vertex colour; ink colour per material.
import * as THREE from 'three';
import {toon} from './ink';
import * as T from './tex';

let M: ReturnType<typeof make> | null = null;
const rep = (t: THREE.Texture) => t;
function make() {
  return {
    stucco: toon('stucco', {map: rep(T.stucco()), uvm: 4, ink: '#4a2c34'}),
    ashlar: toon('ashlar', {map: T.ashlar(), uvm: 2.2, ink: '#3a2a3a'}),
    ashlarD: toon('ashlarD', {map: T.ashlar('#b8a888'), uvm: 2.0, ink: '#30243a'}),
    trim: toon('trim', {color: '#efe2c4', ink: '#4a3a44'}),
    stone: toon('stone', {color: '#cbbb9c', ink: '#3a2c3a'}),
    cobble: toon('cobble', {map: T.cobbles(), uvm: 3, ink: '#2a2030'}),
    cobbleRoad: toon('cobbleRoad', {map: T.cobbles('#9a8a7a'), uvm: 2.4, ink: '#2a2030'}),
    roof: toon('roof', {map: T.coppi(), uvm: 2, ink: '#3a1a1c'}),
    roofFlat: toon('roofFlat', {color: '#b85a36', ink: '#3a1a1c'}),
    barnWood: toon('barnWood', {map: T.planks('#8e7866', true, 10, 4), uvm: 2.4, ink: '#2a1e20'}),
    barnWoodL: toon('barnWoodL', {map: T.planks('#a89078', true, 8, 6), uvm: 2, ink: '#2a1e20'}),
    wood: toon('wood', {map: T.planks('#a8784a', false, 6, 9), uvm: 1.6, ink: '#2e1a1a'}),
    woodD: toon('woodD', {map: T.planks('#6a4430', false, 6, 3), uvm: 1.6, ink: '#22141a'}),
    beam: toon('beam', {color: '#6a4632', ink: '#22141a'}),
    shutter: toon('shutter', {map: T.slats(), ink: '#1c2a24'}),
    win: new THREE.MeshBasicMaterial({map: T.windowTex(false), vertexColors: true, color: new THREE.Color(0.85, 0.85, 0.9)}),
    winLit: new THREE.MeshBasicMaterial({map: T.windowTex(true), vertexColors: true}),
    door: toon('door', {map: T.doorTex('#6a3a24'), ink: '#22141a'}),
    doorG: toon('doorG', {map: T.doorTex('#3e5a48', false), ink: '#1a2420'}),
    churchDoor: toon('churchDoor', {map: T.doorTex('#5a2e1e'), ink: '#1e1014'}),
    iron: toon('iron', {color: '#3a3644', ink: '#141018'}),
    bronze: toon('bronze', {color: '#c08a3a', ink: '#3a2010', emissive: new THREE.Color('#3a2408')}),
    gold: toon('gold', {color: '#f0c050', ink: '#4a2c10', emissive: new THREE.Color('#5a3a08')}),
    rope: toon('rope', {color: '#c8a46a', ink: '#3a2414'}),
    ropeWet: toon('ropeWet', {color: '#6a5236', ink: '#22160e', emissive: new THREE.Color('#1a1208')}),
    water: toon('water', {color: '#5fa8c8', ink: '#1a3040', emissive: new THREE.Color('#10303a')}),
    dirt: toon('dirt', {map: T.dirt(), uvm: 4, ink: '#2a1a14'}),
    grass: toon('grass', {map: T.grass(), uvm: 3, ink: '#1e2a14'}),
    vines: toon('vines', {map: T.vines(), uvm: 8, ink: '#1e2a14'}),
    leaf: toon('leaf', {color: '#5a8a3a', ink: '#1a2a14'}),
    cypress: toon('cypress', {color: '#2e5a3a', ink: '#0e1e18'}),
    hay: toon('hay', {map: T.hayTex(), uvm: 1.2, ink: '#5a3a10'}),
    cloth: toon('cloth', {color: '#ffffff', side: THREE.DoubleSide, ink: '#3a2a3a'}),
    canvasR: toon('canvasR', {map: T.stripes('#c8432a', '#f2e3c0'), side: THREE.DoubleSide, ink: '#4a1a14'}),
    canvasG: toon('canvasG', {map: T.stripes('#2f6f5a', '#f2e3c0'), side: THREE.DoubleSide, ink: '#14281e'}),
    canvasB: toon('canvasB', {map: T.stripes('#2f4f8a', '#f2e3c0'), side: THREE.DoubleSide, ink: '#141e38'}),
    canvasY: toon('canvasY', {map: T.stripes('#e0a030', '#f2e3c0'), side: THREE.DoubleSide, ink: '#4a3010'}),
    terracotta: toon('terracotta', {color: '#c4643a', ink: '#3a1a10'}),
    plain: toon('plain', {color: '#ffffff', ink: '#3a2a3a'}),
    barrel: toon('barrel', {map: T.barrelTex(false), ink: '#2a1610'}),
    barrelP: toon('barrelP', {map: T.barrelTex(true), ink: '#2a1610'}),
    strata: toon('strata', {map: T.strata(), uvm: 6, ink: '#2a1610'}),
    rose: toon('rose', {map: T.roseTex(), ink: '#241726'}),
    spire: toon('spire', {map: T.shingles('old'), uvm: 1.6, ink: '#1e1014'}),
    spireNew: toon('spireNew', {map: T.shingles('new'), uvm: 1.6, ink: '#3a2414'}),
    spireBurnt: toon('spireBurnt', {map: T.shingles('burnt'), uvm: 1.6, ink: '#0a0608'}),
    bell: toon('bellSkin', {map: T.bellTex(), ink: '#3a2010', emissive: new THREE.Color('#2a1804')}),
    keg: toon('keg', {map: T.kegTex(), ink: '#2a1610'}),
    chalk: new THREE.MeshBasicMaterial({map: T.chalkTex(), transparent: true, vertexColors: true, depthWrite: false, color: new THREE.Color(0.85, 0.85, 0.85)}),
    soot: toon('soot', {color: '#4a3a32', ink: '#2a1a14'}),
    charred: (() => { const c = toon('charred', {color: '#8a5a3c', ink: '#4a2a1a', emissive: new THREE.Color('#1a0c06')}); (c.userData as any).inkMul = 0.55; return c; })(),
    lampGlass: new THREE.MeshBasicMaterial({color: new THREE.Color('#ffd890').multiplyScalar(1.0), vertexColors: true}),
  };
}
export const mats = () => (M ??= make());
export type Mats = ReturnType<typeof make>;
