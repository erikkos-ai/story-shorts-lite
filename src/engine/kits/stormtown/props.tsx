// STORMTOWN hand props (toon + ink, period-correct 1760s): hammer, spade, bucket, teacup, basket, cane, crucifix on a
// chain, pitchfork, candle. Each: local grip/base at the origin, +y up, place with p (world) and r (euler).
import React, {useMemo} from 'react';
import {Builder, G, toon} from './ink';
import {mats} from './mats';
import type {V3} from '../../core/clock';

type P = {p: V3; r?: V3; s?: number};
const make = (f: (b: Builder) => void) => () => { const b = new Builder(); f(b); return b.build({inkMul: 1.2}); };
const KIT = {
  hammer: make((b) => { const m = mats(); b.cyl(m.beam, [0, 0.16, 0], 0.018, 0.36, '#a8784a'); b.box(m.iron, [0, 0.35, 0], [0.16, 0.05, 0.05]); b.cyl(m.iron, [0.08, 0.35, 0], 0.03, 0.05, undefined, 'cyl', [0, 0, Math.PI / 2]); }),
  spade: make((b) => { const m = mats(); b.cyl(m.beam, [0, 0.55, 0], 0.02, 1.1, '#a8784a'); b.box(m.beam, [0, 1.12, 0], [0.16, 0.03, 0.03]); b.box(m.iron, [0, -0.08, 0], [0.2, 0.28, 0.02]); }),
  bucket: make((b) => { const m = mats(); b.add(G.pot, m.wood, [0, 0.15, 0], [0.32, 0.3, 0.32], undefined, '#9a7048'); for (const y of [0.05, 0.25]) b.cyl(m.iron, [0, y, 0], 0.165, 0.025); b.add(G.arch, m.iron, [0, 0.3, 0], [0.32, 0.3, 0.6]); b.cyl(m.water, [0, 0.27, 0], 0.14, 0.02); }),
  cup: make((b) => { const m = mats(); b.add(G.pot, m.plain, [0, 0.04, 0], [0.08, 0.08, 0.08], undefined, '#f2efe6'); b.add(G.torus, m.plain, [0.045, 0.045, 0], [0.05, 0.05, 0.3], undefined, '#f2efe6'); b.cyl(m.plain, [0, 0.075, 0], 0.033, 0.005, '#6a3a1a'); }),
  basket: make((b) => { const m = mats(); b.add(G.pot, m.hay, [0, 0.14, 0], [0.5, 0.28, 0.36], undefined, '#c8a060'); b.add(G.arch, m.hay, [0, 0.28, 0], [0.4, 0.4, 0.8], undefined, '#a8803a'); for (let i = 0; i < 4; i++) b.box(m.cloth, [-0.1 + i * 0.07, 0.3, 0], [0.12, 0.06, 0.2], [0, 0, 0.3 * i], ['#f2efe6', '#c8432a', '#3a6aa8', '#f2d48a'][i]); }),
  cane: make((b) => { const m = mats(); b.cyl(m.beam, [0, 0.45, 0], 0.016, 0.9, '#5a3a24'); b.add(G.arch, m.beam, [0.05, 0.9, 0], [0.12, 0.12, 0.4], undefined, '#5a3a24'); }),
  crucifix: make((b) => { const m = mats(); b.box(m.gold, [0, 0, 0], [0.03, 0.16, 0.015]); b.box(m.gold, [0, 0.03, 0], [0.1, 0.03, 0.015]); for (let i = 1; i < 9; i++) b.sph(m.gold, [Math.sin(i * 0.35) * 0.02, 0.08 + i * 0.025, 0], 0.012); }),
  pitchfork: make((b) => { const m = mats(); b.cyl(m.beam, [0, 0.7, 0], 0.02, 1.4, '#a8784a'); b.box(m.iron, [0, 1.42, 0], [0.22, 0.03, 0.03]); for (const x of [-0.1, 0, 0.1]) b.add(G.cone, m.iron, [x, 1.58, 0], [0.025, 0.32, 0.025]); }),
  candle: make((b) => { const m = mats(); b.cyl(m.iron, [0, 0.01, 0], 0.07, 0.02, '#c8a050'); b.cyl(m.plain, [0, 0.11, 0], 0.025, 0.18, '#f2efe6'); b.add(G.cone, toon('flameT', {color: '#ffd060', emissive: '#ff9a30' as any, ink: '#a04010'}), [0, 0.24, 0], [0.03, 0.07, 0.03]); }),
};
export type PropKind = keyof typeof KIT;
/** <HandProp kind="hammer" p={[x,y,z]} r={[...]} /> */
export const HandProp: React.FC<P & {kind: PropKind}> = ({kind, p, r = [0, 0, 0], s = 1}) => {
  const g = useMemo(() => KIT[kind](), [kind]);
  return <primitive object={g.clone()} position={p} rotation={r} scale={s} />;
};
