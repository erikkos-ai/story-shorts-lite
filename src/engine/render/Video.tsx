// RENDER composition (premium): every frame is one or two "sides" (two during a dissolve: the outgoing and the incoming take,
// both rendered with their own camera move, mood and post chain), then transition overlays and captions.
// Look/mood/transition/caption/focus API for videos: ../look/LOOK-API.md
import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig, Audio, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {TOTAL} from '../core/clock';
import {stage, velocities} from '../core/staging';
import {Character, setCharTint} from '../chars/rig';
import {AUDIO, SetBefore, SetAfter, useSetData} from '@story/set';
import {sideState, trAt, flashCutOverlay, applySide, twoSided, styleOf, type SideState, type SideKey} from './side';
import {Post} from './Post';
import {MoodLights, Shafts, Dust, Practicals, ContactShadows} from './fx';
import {Caption} from './captions';
import type {Tod} from '../look/look';
import * as LOOKCFG from '@story/look';
export {TOTAL};

const Rig: React.FC<{S: SideState}> = ({S}) => { const {camera} = useThree(); camera.layers.enableAll(); applySide(camera as THREE.PerspectiveCamera, S.cam, S.yaw); return null; };

const tint = new THREE.Color();
/** character light tint for this side: mood tint (bodies full, faces 20 % inside the rig), lightning + explosion */
const charTintOf = (S: SideState) => {
  const m = S.mood, f = S.fx;
  tint.setRGB(1 + (m.charTint[0] - 1) * 0.7, 1 + (m.charTint[1] - 1) * 0.7, 1 + (m.charTint[2] - 1) * 0.7);
  tint.r += f.light * f.lightCol[0] * 0.3 + f.boom * f.boomCol[0] * 0.5; tint.g += f.light * f.lightCol[1] * 0.3 + f.boom * f.boomCol[1] * 0.3; tint.b += f.light * f.lightCol[2] * 0.35;
  return tint;
};

/** one side: scene + lights + fx + post, in its own WebGL canvas */
const SideScene: React.FC<{S: SideState; d: any; height: number; hd: boolean}> = ({S, d, height, hd}) => {
  const ref = React.useRef(S); ref.current = S;
  const st = stage(S.stageF), vel = velocities(S.stageF, st), cam = S.cam.p;
  const tod: Tod = S.mood.sunDisc > 0.5 && S.mood.skyMix < 0.6 ? 'golden' : 'day';
  return (<>
    <color attach="background" args={['#2a3a6a']} />
    <Rig S={S} />
    <MoodLights S={S} hd={hd} />
    <SetBefore d={d} f={S.stageF} st={st} cam={cam} vel={vel} tod={tod} />
    {st.people.map((p, i) => <Character key={i} c={p} f={S.stageF} cam={cam} vel={vel[i]} />)}
    <SetAfter d={d} f={S.stageF} st={st} cam={cam} vel={vel} tod={tod} />
    <ContactShadows people={st.people} />
    <Shafts S={S} /><Dust S={S} height={height} /><Practicals S={S} />
    <Post S={ref} onBefore={() => setCharTint(charTintOf(ref.current))} />
  </>);
};

const Side: React.FC<{S: SideState; width: number; height: number; d: any; z: number; opacity: number; css?: React.CSSProperties}> = ({S, width, height, d, z, opacity, css}) => (
  <AbsoluteFill style={{zIndex: z, opacity, ...css}}>
    <ThreeCanvas width={width} height={height} shadows camera={{fov: 38, near: 0.05, far: 450}} gl={{antialias: false, powerPreference: 'high-performance'}}>
      <SideScene S={S} d={d} height={height} hd={width >= 1000} />
    </ThreeCanvas>
  </AbsoluteFill>
);

export const Video: React.FC = () => {
  const fr = useCurrentFrame(), {width, height} = useVideoConfig(), rt = fr / 30;
  const d = useSetData();
  const tr = trAt(rt);
  // primary side = the take that owns this frame; during a dissolve a second canvas renders the other take
  const dissolve = tr && twoSided(tr.t.kind);
  const primaryKey: SideKey = tr ? (rt < tr.t.tc - 1e-6 ? 'A' : 'B') : null;
  const P = sideState(rt, primaryKey, tr?.t ?? null);
  const O = dissolve ? sideState(rt, primaryKey === 'A' ? 'B' : 'A', tr!.t) : null;
  const style = dissolve ? styleOf(tr!.t) : 'dissolve', a = dissolve ? tr!.alpha : 0;
  // per style: B opacity, B mask (wipe), black dip overlay. A always sits underneath at full opacity.
  const sm = (e0: number, e1: number, x: number) => { const u = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return u * u * (3 - 2 * u); };
  const alphaB = style === 'dissolve' ? a : style === 'dip' ? sm(0.42, 0.58, a) : 1;
  const dip = style === 'dip' ? 0.88 * (1 - Math.abs(2 * a - 1)) ** 0.7 : 0;
  let maskB: React.CSSProperties | undefined;
  if (style === 'wipe' && dissolve) {
    const dir = tr!.t.dir, side = dir === 1 ? 'to right' : dir === -1 ? 'to left' : dir === 2 ? 'to bottom' : 'to top', soft = 14, e = a * (100 + soft) - soft / 2;
    const g = `linear-gradient(${side}, black ${e - soft / 2}%, transparent ${e + soft / 2}%)`;
    maskB = {WebkitMaskImage: g, maskImage: g};
  }
  const flashOv = tr && tr.t.kind === 'flash' ? flashCutOverlay(tr.k) : 0;
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {AUDIO.voice && <Audio src={staticFile(AUDIO.voice)} />}
      {AUDIO.bed && <Audio src={staticFile(AUDIO.bed)} />}
      {/* slot 0 always mounted (stable WebGL context); A below, B on top with the dissolve alpha */}
      <Side S={P} width={width} height={height} d={d} z={primaryKey === 'B' ? 2 : 1} opacity={primaryKey === 'B' && dissolve ? alphaB : 1} css={primaryKey === 'B' ? maskB : undefined} />
      {O && <Side S={O} width={width} height={height} d={d} z={primaryKey === 'B' ? 1 : 2} opacity={primaryKey === 'B' ? 1 : alphaB} css={primaryKey === 'B' ? undefined : maskB} />}
      {dip > 0 && <AbsoluteFill style={{zIndex: 4, backgroundColor: '#0d0a14', opacity: dip}} />}
      {flashOv > 0 && <AbsoluteFill style={{zIndex: 5, backgroundColor: '#f2f6ff', opacity: flashOv}} />}
      <AbsoluteFill style={{zIndex: 6}}><Caption rt={rt} width={width} height={height} S={P} /></AbsoluteFill>
      {((LOOKCFG as any).LOOK_DEBUG || process.env.REMOTION_LOOK_DEBUG) && <div style={{position: 'absolute', zIndex: 7, left: 6, top: 6, color: '#ff0', font: `${Math.round(width / 40)}px monospace`, textShadow: '0 0 3px #000', whiteSpace: 'pre'}}>
        {`f${fr} ${P.cam.shot} ${tr ? tr.t.kind + ' k' + tr.k : ''}\nspeed ${P.speed.toFixed(0)}%W/s blur ${P.blur.toFixed(2)}\ndof ${P.dof.px.toFixed(1)}px @${P.dof.focus.toFixed(2)}m`}</div>}
    </AbsoluteFill>
  );
};
