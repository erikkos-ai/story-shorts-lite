// LIGHTNING solids: the stormtown kit boxes + gate waivers (each with its reason).
import {stormSolids} from '../../engine/kits/stormtown/layout';
type Box = [number, number, number, number, number, number, string];
export const SOLIDS: Box[] = stormSolids();
export const LOGIC_SOLIDS: Box[] = [];
type Wv = {key: string; kind: string; why: string};
const keys = (take: string, n = 7) => Array.from({length: n}, (_, i) => [`${take}${i}`, `${take}${i}~`]).flat();
const W = (takes: string[], kind: string, why: string): Wv[] => takes.flatMap((t) => keys(t).map((key) => ({key, kind, why})));
export const GATE_WAIVERS: Wv[] = [
  ...W(['rod', 'insult', 'anatomy', 'mock', 'storm2barn', 'storm3', 'standing', 'rodslide', 'priest', 'church', 'powder', 'titters'], 'FLOOR',
    'stormtown terrain is not flat: feet stand on the barn plateau (y 22), the hill street (slopeY), the spire scaffold (y 30.6) or the powder-vault floor (y -3). The gate assumes y = 0; contact checked on the renders.'),
  ...W(['louder'], 'FLOOR', 'the bell-ringer is thrown through the air 25.25-26.10 s (scripted: "throws the bell-ringer flat on his back"); he lands at y = 0.'),
  ...W(['powder'], 'CAMIN', 'the powder vault is below grade (floor y -3): the camera is inside the vault, not under a floor.'),
  ...W(['ringing', 'belfry'], 'CAMIN', 'the camera rides up the hollow campanile shaft along the bell rope into the open belfry; the kit solid is the tower\'s full outer box.'),
  {key: 'ringing2~', kind: 'JITTER', why: 'the 0.5 s crane up the near-black campanile shaft (hidden-cut passage from the ceiling hole to the bell): the aim jumps 23 m up the rope, the zoom metric spikes for 1 frame; nothing readable is on screen.'},
  ...W(['rodwide', 'barnview', 'churchwide', 'powder2', 'powder3', 'powder4'], 'FLOOR',
    'same uneven terrain: the inventor on the barn roof (y 29.4), townsfolk on the barn plateau (y 21.9), the priest on the spire scaffold (y 30.5) and in the powder vault (y -3).'),
  ...W(['powder2', 'powder3', 'powder4'], 'CAMIN', 'inside the below-grade powder vault (floor y -3), as for the other powder takes.'),
  ...W(['flat'], 'FLOOR', 'the bell-ringer lies flat on his back after the shock: his body sits 8 cm up on its own thickness.'),
  {key: 'laughers1', kind: 'FGBLOCK', why: 'one frame: a laughing townsman crosses the foreground during the pan; the subject is readable before and after.'},
  {key: 'louder0', kind: 'FGBLOCK', why: 'the POV aim point is the bell-ringer\'s landing spot: he himself flies into it (he is the subject).'},
  {key: 'louder1', kind: 'FGBLOCK', why: 'the POV aim point is the landed bell-ringer himself (he is the subject, lying on the floor); the checker sees him as a foreground person in front of his own landing point.'},
  {key: 'flat0', kind: 'FGBLOCK', why: 'the flattened bell-ringer lying in the foreground IS the subject of the beat; the POV aim is the doorway behind him where the priest appears.'},
];
