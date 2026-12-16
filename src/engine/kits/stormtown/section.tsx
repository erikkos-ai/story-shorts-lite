// STORMTOWN "ant-farm slice" cutaways: the ground is clipped away in a box in front of a section plane, and the
// cut faces are capped with drawn soil strata (topsoil / clay / damp dark). k = 0..1 animates the slice opening.
//   <SoilSection kind="barn" k={..}/>  plane through the NW-corner wire: wire -> dirt -> 1 m down to the stake (camera north, looking +z)
//   <SoilSection kind="vault" k={..}/> plane on the church's east flank: the powder vault under the nave (camera east, looking -x)
//      use with <StormTown section/> (east nave + vault walls left out). The tower cutaway is <StormTown towerCut/>.
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {Builder, toon, RNG} from './ink';
import {mats} from './mats';
import {BARN, WIRE, CRYPT, CHURCH} from './layout';

function soilTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!, r = RNG(5);
  const band = (y0: number, y1: number, col: string) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y0 + Math.sin(x * 0.02 + y0) * 6); g.lineTo(1024, y1); g.lineTo(0, y1); g.closePath(); g.fill(); };
  band(0, 512, '#5a3e2a'); band(0, 512, '#6a4a30'); band(70, 512, '#b8844a'); band(150, 512, '#a8743e'); band(240, 512, '#c8964e'); band(320, 512, '#6a4a30'); band(400, 512, '#4a3222');
  for (let k = 0; k < 160; k++) { const x = r() * 1024, y = 80 + r() * 420, s = 3 + r() * 10; g.fillStyle = y > 320 ? '#9a8068' : '#e0c8a0'; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(36,23,38,.7)'; g.lineWidth = 2; g.stroke(); }
  g.strokeStyle = 'rgba(60,40,20,.7)'; g.lineWidth = 2; for (let k = 0; k < 30; k++) { let x = r() * 1024, y = 10; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 20; y += 8 + r() * 10; g.lineTo(x, y); } g.stroke(); }
  for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(40,24,14,.35)'; g.beginPath(); g.ellipse(r() * 1024, 340 + r() * 160, 20 + r() * 30, 4, 0, 0, 7); g.fill(); }   // damp patches (dark brown)
  g.strokeStyle = 'rgba(70,45,25,.8)'; g.lineWidth = 3; for (let k = 0; k < 18; k++) { let x = r() * 1024, y = 20; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { x += (r() - 0.5) * 26; y += 10 + r() * 16; g.lineTo(x, y); } g.stroke(); }   // roots
  g.fillStyle = 'rgba(36,23,38,1)'; g.fillRect(0, 0, 1024, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const GROUND = () => { const m = mats(); return [m.dirt, m.grass, m.cobble, m.cobbleRoad, m.stone, m.leaf] as THREE.Material[]; };

type Spec = {planes: (k: number) => THREE.Plane[]; caps: () => THREE.Group; affects: () => THREE.Material[]};
const SPEC: Record<'barn' | 'vault', Spec> = {
  barn: (() => {   // section plane x = xc just behind the buried wire; camera on the east (+x) side looking west
    const xc = WIRE[WIRE.length - 1][0] - 0.07, z0 = BARN.z + BARN.d / 2 - 3.6, z1 = BARN.z + BARN.d / 2 + 2.4, y0 = BARN.y - 2.4, D = 7;
    return {
      planes: (k) => [new THREE.Plane(new THREE.Vector3(-1, 0, 0), xc), new THREE.Plane(new THREE.Vector3(1, 0, 0), -(xc + D * k)), new THREE.Plane(new THREE.Vector3(0, 0, 1), -z1), new THREE.Plane(new THREE.Vector3(0, 0, -1), z0)],
      caps: () => { const b = new Builder(), m = toon('soil', {map: soilTex(), ink: '#2a1a14', emissive: new THREE.Color('#3a2414')}), side = toon('soilSide', {map: soilTex(), ink: '#2a1a14', color: '#d8c8b8', emissive: new THREE.Color('#2a1a0e')});
        b.box(m, [xc - 0.25, (y0 + BARN.y) / 2 - 0.02, (z0 + z1) / 2], [0.5, BARN.y - y0, z1 - z0]);
        for (const z of [z0 - 0.25, z1 + 0.25]) b.box(side, [xc + D / 2, (y0 + BARN.y) / 2 - 0.02, z], [D, BARN.y - y0, 0.5]);
        b.box(side, [xc + D / 2, y0 - 0.25, (z0 + z1) / 2], [D, 0.5, z1 - z0 + 1]);
        return b.build({inkMul: 1.2}); },
      affects: GROUND,
    };
  })(),
  vault: (() => {
    const xc = CHURCH.x + CHURCH.w / 2 + 0.05, z0 = CRYPT.z0 - 2.5, z1 = CRYPT.z1 + 1.2, y0 = CRYPT.floor - 2.0, D = 16;
    return {
      planes: (k) => [new THREE.Plane(new THREE.Vector3(-1, 0, 0), xc), new THREE.Plane(new THREE.Vector3(1, 0, 0), -(xc + D * k)), new THREE.Plane(new THREE.Vector3(0, 0, 1), -z1), new THREE.Plane(new THREE.Vector3(0, 0, -1), z0)],
      caps: () => { const b = new Builder(), m = toon('soilV', {map: soilTex(), ink: '#2a1a14', emissive: new THREE.Color('#3a2414')}), side = toon('soilSideV', {map: soilTex(), ink: '#2a1a14', color: '#c8b8b8'});
        const hz0 = CRYPT.z0 - 0.6, hz1 = CRYPT.z1 + 0.6, hy0 = CRYPT.floor - 0.4;
        b.box(m, [xc - 0.25, (y0 + hy0) / 2, (z0 + z1) / 2], [0.5, hy0 - y0, z1 - z0]);
        b.box(m, [xc - 0.25, (y0) / 2, (z0 + hz0) / 2], [0.5, -y0, hz0 - z0]); b.box(m, [xc - 0.25, (y0) / 2, (hz1 + z1) / 2], [0.5, -y0, z1 - hz1]);
        for (const z of [z0 - 0.25, z1 + 0.25]) b.box(side, [xc + D / 2, y0 / 2 - 0.02, z], [D, -y0, 0.5]);
        b.box(side, [xc + D / 2, y0 - 0.25, (z0 + z1) / 2], [D, 0.5, z1 - z0 + 1]);
        // crypt wall section caps (stone hatch colour) so the cut reads as solid masonry
        const st = mats().ashlarD; b.box(st, [xc - 0.3, (CRYPT.floor - 0.4 + CRYPT.spring) / 2, CRYPT.z0 - 0.3], [0.62, CRYPT.spring - CRYPT.floor + 0.4, 0.62]); b.box(st, [xc - 0.3, (CRYPT.floor - 0.4 + CRYPT.spring) / 2, CRYPT.z1 + 0.3], [0.62, CRYPT.spring - CRYPT.floor + 0.4, 0.62]);
        b.box(st, [xc - 0.3, CRYPT.floor - 0.2, (CRYPT.z0 + CRYPT.z1) / 2], [0.62, 0.4, CRYPT.z1 - CRYPT.z0 + 1.2]);
        return b.build({inkMul: 1.2}); },
      affects: GROUND,
    };
  })(),
};

/** the ground slice. k: 0 = closed (no cut), 1 = fully open. Mount it only on the cutaway shots. */
export const SoilSection: React.FC<{kind: 'barn' | 'vault'; k?: number}> = ({kind, k = 1}) => {
  const {gl} = useThree(), S = SPEC[kind];
  const caps = useMemo(() => S.caps(), [kind]);
  const planes = S.planes(Math.max(0.0001, k));
  useLayoutEffect(() => {
    gl.localClippingEnabled = true;
    for (const m of S.affects()) { m.clippingPlanes = planes; m.clipIntersection = true; m.needsUpdate = true; }
    return () => { for (const m of S.affects()) { m.clippingPlanes = null; m.clipIntersection = false; m.needsUpdate = true; } };
  });
  caps.visible = k > 0.001;
  return <primitive object={caps} />;
};
