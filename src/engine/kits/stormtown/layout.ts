// STORMTOWN layout: every placement + the named ANCHORS / PATHS / PROPS other agents use (stager, camera, FX).
// Units: metres, y up. Piazza centred on the origin (y = 0). The church of San Nazaro faces +z (south) from z = -13.5,
// campanile to its east. ONE STREET leaves the piazza to the east (+x) and climbs the hill to the inventor's barn at the
// top (x ~ 330, y = 22, ~320 m from the tower). Characters are ~1.6 m tall.
// Screen convention from the director: piazza = downhill/screen-left, barn = uphill/screen-right (camera looking north).
import type {V3} from '../../core/clock';

const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** barn plateau height */
export const BY = 22;
/** street / hillside ground height (rises east of the piazza) */
export const slopeY = (x: number) => BY * sm(24, 292, x);

export type HouseSpec = {x: number; z: number; ry: number; w: number; d: number; fl: number; col: string; sign?: [string, string, string, string?]; shop?: 'awning' | 'arch' | 'door'; aw?: 'R' | 'G' | 'B' | 'Y'; balc?: boolean; seed: number; id: string; street?: boolean; y?: number};
const S = Math.PI, E = -Math.PI / 2, Wd = Math.PI / 2;
const COLS = ['#e8b87a', '#d98a6a', '#f0d49a', '#e9a86a', '#f2dfb0', '#cf7a5a', '#e8c48a', '#e6a07a', '#efcf96', '#dca070'];
const STREET_SIGNS: [string, string, string, string?][] = [['FABBRO', '#3a3036', '#f2d48a'], ['FORNAIO', '#7a2a22', '#f6e7c4'], ['CALZOLAIO', '#2a3a5a', '#f6e7c4'], ['OSTERIA', '#5a1e2a', '#f2d48a'], ['DROGHERIA', '#2f5a48', '#f6e7c4'], ['BARBIERE', '#7a2a22', '#f6e7c4'], ['VINAIO', '#5a1e2a', '#f2d48a'], ['CERERIA', '#7a4a1e', '#f6e7c4']];
/** facades (front = local +z). ry: 0 faces +z, PI faces -z, -PI/2 faces -x, PI/2 faces +x */
export const HOUSES: HouseSpec[] = [
  {id: 'w1', x: -18.5, z: -8.5, ry: Wd, w: 7, d: 7, fl: 3, col: '#e8b87a', sign: ['FORNO', '#7a2a22', '#f6e7c4', 'PANE · FOCACCIA'], shop: 'awning', aw: 'R', balc: true, seed: 1},
  {id: 'w2', x: -18.5, z: -1.5, ry: Wd, w: 6.5, d: 7, fl: 4, col: '#d98a6a', sign: ['FARMACIA', '#2f5a48', '#f6e7c4'], shop: 'arch', seed: 2},
  {id: 'w3', x: -18.5, z: 9, ry: Wd, w: 7, d: 7, fl: 3, col: '#f0d49a', sign: ['VINI', '#5a1e2a', '#f2d48a', 'OSTERIA DEL GALLO'], shop: 'awning', aw: 'G', balc: true, seed: 3},
  {id: 's1', x: -11, z: 16.5, ry: S, w: 7, d: 7, fl: 3, col: '#e9a86a', sign: ['MACELLERIA', '#8a2a22', '#f6e7c4'], shop: 'awning', aw: 'R', seed: 4},
  {id: 's2', x: -4, z: 16.5, ry: S, w: 7, d: 7, fl: 4, col: '#f2dfb0', sign: ['SARTORIA', '#2a3a5a', '#f6e7c4', 'ABITI · STOFFE'], shop: 'arch', balc: true, seed: 5},
  {id: 's3', x: 3, z: 16.5, ry: S, w: 7, d: 7, fl: 3, col: '#cf7a5a', sign: ['CAFFÈ', '#3a2418', '#f2d48a'], shop: 'awning', aw: 'Y', seed: 6},
  {id: 's4', x: 10.5, z: 16.5, ry: S, w: 8, d: 7, fl: 3, col: '#e8c48a', sign: ['FERRAMENTA', '#3a3a44', '#f2d48a', 'FERRO · CHIODI'], shop: 'arch', balc: true, seed: 7},
  {id: 'e1', x: 18.5, z: -9, ry: E, w: 8, d: 7, fl: 4, col: '#e6a07a', sign: ['LOCANDA', '#5a2a1e', '#f6e7c4', 'LETTI · CENA'], shop: 'arch', balc: true, seed: 8},
  {id: 'e2', x: 18.5, z: 9, ry: E, w: 8, d: 7, fl: 3, col: '#efcf96', sign: ['SALUMERIA', '#2f5a48', '#f6e7c4'], shop: 'awning', aw: 'G', seed: 9},
  {id: 'n1', x: -17.2, z: -17, ry: 0, w: 8, d: 7, fl: 3, col: '#dca070', sign: ['BOTTEGA', '#7a4a1e', '#f6e7c4', 'CERA · CANDELE'], shop: 'awning', aw: 'B', seed: 10},
  {id: 'n2', x: 14, z: -17, ry: 0, w: 7, d: 7, fl: 4, col: '#f0c890', seed: 11, balc: true, shop: 'door'},
];
// the street up the hill: both sides, x 24 .. 286, every house sits on the slope
{
  let k = 0;
  for (const side of [-1, 1]) for (let x = 25.5; x < 284; k++) {
    const w = 6 + ((k * 7) % 5) * 0.5, gap = (k % 6 === 5) ? 4 : 0.3, cx = x + w / 2, fl = 2 + ((k * 3) % 3 === 0 ? 1 : 0) + (cx < 60 ? 1 : 0);
    HOUSES.push({id: `st${side < 0 ? 'N' : 'S'}${Math.round(cx)}`, x: cx, z: side * 7.5, ry: side < 0 ? 0 : S, w, d: 6, fl, col: COLS[(k * 3 + (side > 0 ? 1 : 0)) % COLS.length], seed: 20 + k,
      shop: k % 3 === 0 ? 'awning' : k % 3 === 1 ? 'door' : 'arch', aw: (['R', 'G', 'B', 'Y'] as const)[k % 4], balc: k % 2 === 0, sign: k % 4 === 1 ? STREET_SIGNS[k % STREET_SIGNS.length] : undefined, street: true, y: slopeY(cx)});
    x += w + gap;
  }
}

export const CHURCH = {x: -3, zFront: -13.5, w: 12, len: 20, wallH: 11, faceH: 17.5, podium: 0.72};
export const TOWER = {x: 7.2, z: -17, s: 5.4, shaftH: 24, chamberH: 6};
/** wooden spire 30.5 .. 38.5, gold ball 38.7, iron cross to 41.6 */
export const SPIRE = {base: 30.5, top: 38.5, crossTop: 41.6};
/** powder vault under the nave (crown above grade: the church stands on a podium; barred window at grade on the east side) */
export const CRYPT = {x0: -8.4, x1: 2.4, z0: -32, z1: -20.5, floor: -3.0, spring: 0.9, crown: 2.5};
/** cellar bulkhead doors on the west flank of the nave + steps down */
export const CELLAR = {x: -10.2, z: -17.5};
/** barn: ridge along x, set 12 m north of the street axis at the top of the hill. FRONT = the EAST gable (big doors, faces
 *  the yard / fields). The SE corner carries the wire (east face) + the downpipe (south face). Camera in the yard looking
 *  west down the street: barn screen-right, town + campanile screen-left, wire on the near corner. */
export const BARN = {x: 330, y: BY, z: -12, w: 11, d: 7, wallH: 4.2, ridgeH: 7.3, eaveH: 4.3, over: 0.5};
const ex = BARN.w / 2, sz = BARN.d / 2;   // local: east gable plane x = +ex, south wall plane z = +sz
/** rod: on the ridge 1.6 m in from the east gable (world coords) */
export const ROD = {x: BARN.x + ex - 1.6, base: BARN.y + BARN.ridgeH + 0.2, top: BARN.y + BARN.ridgeH + 2.95, tip: BARN.y + BARN.ridgeH + 3.3, r: 0.05};
const roofY = (az: number) => BARN.y + BARN.ridgeH - az * (BARN.ridgeH - BARN.eaveH) / (BARN.d / 2 + BARN.over);
const WZ = sz - 0.3;   // the wire's local z on the east face (just inside the SE corner post)
/** THE WIRE in LOCAL barn coords (x, y world-height, z): rod clamp -> along the ridge on standoffs -> down the east gable's south
 *  barge edge -> round the eave -> down the SE corner on the east face (14 cm off the wall, wooden spacers) -> into the dirt -> 1 m down to the stake */
const WIRE_L: V3[] = [
  [ex - 1.6, ROD.base + 0.04, -0.12], [ex - 1.4, roofY(0) + 0.2, -0.12], [ex + 0.15, roofY(0) + 0.2, 0],
  ...[0.25, 0.5, 0.75].map((t) => [ex + 0.28, roofY(t * (BARN.d / 2 + BARN.over)) + 0.16, t * (BARN.d / 2 + BARN.over)] as V3),
  [ex + 0.28, BARN.y + BARN.eaveH + 0.12, sz + BARN.over - 0.05], [ex + 0.32, BARN.y + BARN.eaveH - 0.25, WZ + 0.2],
  [ex + 0.14, BARN.y + BARN.eaveH - 0.7, WZ], [ex + 0.14, BARN.y + 0.45, WZ], [ex + 0.32, BARN.y + 0.12, WZ], [ex + 0.5, BARN.y - 0.02, WZ],
  [ex + 0.5, BARN.y - 1.0, WZ],
];
/** the wire, world coords */
export const WIRE: V3[] = WIRE_L.map(([x, y, z]) => [x + BARN.x, y, z + BARN.z] as V3);
/** buried iron stake top, world (the stake runs 1.0 m further down) */
export const STAKE: V3 = WIRE[WIRE.length - 1];
/** wooden gutter on the south eave (falls east) + downpipe on the south face at the SE corner, side by side with the wire (world) */
export const GUTTER = {y: BARN.y + BARN.eaveH - 0.08, z: BARN.z + sz + BARN.over - 0.14, pipeX: BARN.x + ex - 1.15, pipeZ: BARN.z + sz + 0.18};
const bx = BARN.x + ex;   // east gable plane, world x
const SZW = BARN.z + sz;  // south wall plane, world z

const bellC: V3 = [TOWER.x, TOWER.shaftH + 3.0, TOWER.z];
const ropeX = TOWER.x + 1.25, ropeZ = TOWER.z + 0.85;
/** bell headstock pivot (bells swing about x) + the rope wheel on the main bell (yz plane at ropeX, radius 0.85) */
export const BELL_PIVOT: V3 = [TOWER.x, TOWER.shaftH + 3.9, TOWER.z];
/** low plank ceiling over the ringer (rope hole at ropeX, ropeZ) */
export const TOWER_CEIL = 3.7;
export const ROPE_XZ = [ropeX, ropeZ] as const;
export const PATHS: Record<string, V3[]> = {
  /** church: cross -> spire -> bell frame -> bell -> wet rope -> through the ceiling hole -> the ringer's hands -> body -> floor */
  rope: [[TOWER.x, SPIRE.crossTop, TOWER.z], [TOWER.x, SPIRE.base, TOWER.z], [TOWER.x, TOWER.shaftH + 4.05, TOWER.z], [ropeX, TOWER.shaftH + 3.9, TOWER.z], [ropeX, TOWER.shaftH + 3.9, ropeZ], [ropeX, TOWER_CEIL, ropeZ], [ropeX, 2.0, ropeZ], [ropeX - 0.12, 1.42, ropeZ + 0.2], [ropeX - 0.15, 0.9, ropeZ + 0.5], [ropeX - 0.15, 0.0, ropeZ + 0.55]],
  /** barn: rod tip -> rod -> wire (outside the wall, on spacers) -> into the dirt -> the buried stake */
  rod: [[ROD.x, ROD.tip, BARN.z] as V3, [ROD.x, ROD.base + 0.04, BARN.z] as V3, ...WIRE.slice(1)],
  /** analogy: a raindrop down a tile channel -> wooden gutter -> downpipe -> spout -> splash in the dirt */
  gutter: [[bx - 2.2, roofY(1.5) + 0.12, BARN.z + 1.5], [bx - 2.2, roofY(3.7) + 0.1, BARN.z + 3.7], [bx - 2.2, GUTTER.y - 0.02, GUTTER.z], [GUTTER.pipeX, GUTTER.y - 0.05, GUTTER.z], [GUTTER.pipeX, GUTTER.y - 0.5, GUTTER.pipeZ], [GUTTER.pipeX, BARN.y + 0.35, GUTTER.pipeZ], [GUTTER.pipeX, BARN.y + 0.12, GUTTER.pipeZ + 0.35], [GUTTER.pipeX, BARN.y + 0.0, GUTTER.pipeZ + 0.75]],
};

/** named anchors (world points). Feet anchors sit on the floor. */
export const ANCHORS: Record<string, V3> = {
  squareCentre: [0, 0, 0], fountain: [0, 0, 0],
  churchDoor: [CHURCH.x, CHURCH.podium, CHURCH.zFront + 0.6],
  churchSteps: [CHURCH.x, 0, CHURCH.zFront + 3.4],
  priestSpot: [CHURCH.x + 1.2, 0, CHURCH.zFront + 4.4],
  crowdSpot: [1, 0, -3.5],
  cellarDoors: [CELLAR.x - 1.5, 0, CELLAR.z],
  tower: [TOWER.x, 0, TOWER.z], towerArch: [TOWER.x, 0, TOWER.z + TOWER.s / 2 + 0.6],
  ringerFeet: [ropeX - 0.15, 0, ropeZ + 0.55],
  ringerLanding: [ropeX - 0.4, 0, ropeZ + 1.9],
  ropeBottom: [ropeX - 0.12, 1.42, ropeZ + 0.2], ropeHole: [ropeX, TOWER_CEIL, ropeZ], ropeTop: [ropeX, TOWER.shaftH + 3.9, ropeZ],
  bellChamber: [TOWER.x, TOWER.shaftH + TOWER.chamberH / 2, TOWER.z], bellMain: bellC,
  cross: [TOWER.x, SPIRE.crossTop - 1, TOWER.z], steeple: [TOWER.x, (SPIRE.base + SPIRE.top) / 2, TOWER.z],
  crypt: [(CRYPT.x0 + CRYPT.x1) / 2, CRYPT.floor, (CRYPT.z0 + CRYPT.z1) / 2],
  cryptStairsTop: [CRYPT.x1 - 0.8, CRYPT.crown - 0.2, CRYPT.z1 - 0.5],
  cryptWindow: [CRYPT.x1, 0.55, (CRYPT.z0 + CRYPT.z1) / 2 + 2.5],
  ninetyTons: [CRYPT.x0 + 0.05, CRYPT.floor + 2.2, (CRYPT.z0 + CRYPT.z1) / 2],
  explosion: [CHURCH.x, 2, CHURCH.zFront - CHURCH.len / 2],
  streetBottom: [24, 0, 0], streetMid: [150, slopeY(150), 0], streetTop: [290, slopeY(290), 0],
  barn: [BARN.x, BARN.y, BARN.z],
  barnDoor: [bx + 0.3, BARN.y, BARN.z + 0.5],
  barnDoorSit: [bx - 0.2, BARN.y, BARN.z + 0.9],
  barnInside: [BARN.x - 2.0, BARN.y, BARN.z + 1.0],
  barnGate: [303.5, slopeY(303.5), 2.2],
  priestAtCorner: [bx + 1.2, BARN.y, SZW + 1.0],
  wireCorner: [bx + 0.14, BARN.y + 2, BARN.z + WZ],
  rodTip: [ROD.x, ROD.tip, BARN.z], rodBase: [ROD.x, ROD.base, BARN.z], ridgeKneel: [ROD.x - 0.9, BARN.y + BARN.ridgeH + 0.1, BARN.z],
  wireDirt: [bx + 0.5, BARN.y, BARN.z + WZ], stake: STAKE,
  gutterCorner: [GUTTER.pipeX, BARN.y + 2, GUTTER.pipeZ], gutterSplash: [GUTTER.pipeX, BARN.y, GUTTER.pipeZ + 0.75],
  hillView: [352, BARN.y + 4, 6],
};

/** camera PROPS (engine takes_api Props: centre + radius or half extents). Use K(t, 'prop:<name>', ...) */
export const PROPS: Record<string, [V3, number | V3]> = {
  rodTip: [[ROD.x, ROD.tip - 0.25, BARN.z], 0.45],
  rod: [[ROD.x, (ROD.base + ROD.tip) / 2, BARN.z], [0.5, 1.8, 0.5]],
  wireCorner: [[bx + 0.14, BARN.y + 2.2, BARN.z + WZ], [0.6, 2.6, 0.6]],
  wireDirt: [[bx + 0.45, BARN.y + 0.15, BARN.z + WZ], 0.6],
  stake: [[STAKE[0], STAKE[1] + 0.5, STAKE[2]], [0.3, 0.9, 0.8]],
  gutterCorner: [[bx - 0.2, BARN.y + 2.2, SZW], [0.9, 2.6, 0.9]],
  barn: [[BARN.x, BARN.y + 4.5, BARN.z], [6.2, 5.2, 4.2]],
  barnDoor: [[bx, BARN.y + 1.8, BARN.z], [0.6, 2, 1.6]],
  tower: [[TOWER.x, 21, TOWER.z], [3.2, 21, 3.2]], belfry: [[TOWER.x, TOWER.shaftH + 3, TOWER.z], [3, 3.2, 3]],
  bells: [[TOWER.x, TOWER.shaftH + 3.2, TOWER.z], 2.2], bellMain: [bellC, 1.0], cross: [[TOWER.x, SPIRE.crossTop - 1.3, TOWER.z], 1.4],
  spire: [[TOWER.x, (SPIRE.base + SPIRE.crossTop) / 2, TOWER.z], [3, 6, 3]],
  ropeBottom: [[ropeX - 0.1, 1.2, ropeZ + 0.3], 0.8], towerBase: [[TOWER.x, 2.0, TOWER.z + 1], [2.4, 2.1, 2]],
  churchFront: [[CHURCH.x, 8, CHURCH.zFront], [7, 9, 1]], churchDoors: [[CHURCH.x, 3, CHURCH.zFront + 0.2], [2.2, 2.8, 0.6]],
  cellarDoors: [[CELLAR.x, 0.5, CELLAR.z], [1.6, 1, 1.6]],
  crypt: [[(CRYPT.x0 + CRYPT.x1) / 2, CRYPT.floor + 2, (CRYPT.z0 + CRYPT.z1) / 2], [5.5, 2.4, 6]],
  ninetyTons: [[CRYPT.x0 + 0.05, CRYPT.floor + 2.2, (CRYPT.z0 + CRYPT.z1) / 2], [0.2, 0.7, 1.6]],
  piazza: [[0, 3, 0], [14, 4, 12]], fountain: [[0, 1.3, 0], 2.6],
  street: [[150, slopeY(150) + 4, 0], [140, 14, 8]],
  explosion: [[CHURCH.x, 20, CHURCH.zFront - 10], 26],
};

/** solids in the engine Box format [x0, x1, y0, y1, z0, z1, label] (for SOLIDS / LOGIC_SOLIDS in a story's solids.ts) */
export type Box = [number, number, number, number, number, number, string];
export function stormSolids(): Box[] {
  const out: Box[] = [];
  for (const h of HOUSES) { const sw = Math.abs(Math.sin(h.ry)) > 0.5, hx = (sw ? h.d : h.w) / 2, hz = (sw ? h.w : h.d) / 2, y = h.y ?? 0; out.push([h.x - hx, h.x + hx, y, y + 3.2 * h.fl + 1, h.z - hz, h.z + hz, 'house ' + h.id]); }
  out.push([CHURCH.x - CHURCH.w / 2, CHURCH.x + CHURCH.w / 2, 0, 18, CHURCH.zFront - CHURCH.len, CHURCH.zFront, 'church']);
  out.push([TOWER.x - TOWER.s / 2, TOWER.x + TOWER.s / 2, 4.6, 40, TOWER.z - TOWER.s / 2, TOWER.z + TOWER.s / 2, 'tower above the open base']);
  out.push([TOWER.x - TOWER.s / 2, TOWER.x + TOWER.s / 2, 0, 40, TOWER.z - TOWER.s / 2, TOWER.z - 0.9, 'tower back half']);
  out.push([-2.7, 2.7, 0, 1, -2.7, 2.7, 'fountain']);
  out.push([BARN.x - BARN.w / 2, BARN.x + BARN.w / 2, BARN.y, BARN.y + 7.5, BARN.z - BARN.d / 2, BARN.z + BARN.d / 2, 'barn']);
  return out;
}
