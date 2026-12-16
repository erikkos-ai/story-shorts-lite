// RENDER post: builds the premium post chain once per canvas and drives it every frame from the side state (mood, fx, camera).
import React from 'react';
import * as THREE from 'three';
import {useThree, useFrame} from '@react-three/fiber';
import {EffectComposer, RenderPass, EffectPass, BloomEffect, DepthOfFieldEffect, GodRaysEffect, SMAAEffect, SMAAPreset, KernelSize} from 'postprocessing';
import {N8AOPostPass} from 'n8ao';
import {InkPass, DepthCopyPass, LookEffect, MotionBlurEffect, GradeEffect, LAYER_FX} from '../look/post';
import type {SideState} from './side';
import * as LOOKCFG from '@story/look';

const tmpV = new THREE.Vector3();
const setC = (c: THREE.Color, a: number[]) => c.setRGB(a[0], a[1], a[2], THREE.LinearSRGBColorSpace);

export type PostRefs = {sun: THREE.Mesh};

export const Post: React.FC<{S: React.MutableRefObject<SideState>; onBefore?: () => void}> = ({S, onBefore}) => {
  const {gl, scene, camera, size} = useThree();
  const P = React.useMemo(() => {
    gl.toneMapping = THREE.NoToneMapping;
    const w = size.width, h = size.height, hd = w >= 1000;
    const composer = new EffectComposer(gl, {frameBufferType: THREE.HalfFloatType, multisampling: 0});
    composer.addPass(new RenderPass(scene, camera));
    const ink = new InkPass(scene, camera); composer.addPass(ink);
    const dc = new DepthCopyPass(camera as THREE.PerspectiveCamera); composer.addPass(dc);
    const ao = new N8AOPostPass(scene, camera, w, h) as any;
    ao.autosetGamma = false;
    Object.assign(ao.configuration, {aoRadius: 0.6, distanceFalloff: 0.35, intensity: 2.2, aoSamples: hd ? 16 : 12, denoiseSamples: 8, denoiseRadius: 8, halfRes: true, depthAwareUpsampling: true, gammaCorrection: false});
    ao.configuration.color = new THREE.Color('#2a1b3d').convertSRGBToLinear();
    composer.addPass(ao);   // swap 1 -> writes buffer B (no depth attachment)
    const look = new LookEffect(ink.rt.texture, dc.rt.texture); composer.addPass(new EffectPass(camera, look));   // swap 2 -> writes A
    const sunMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({color: '#fff', fog: false, depthWrite: false, transparent: true}));
    sunMesh.layers.set(LAYER_FX); sunMesh.frustumCulled = false; sunMesh.scale.setScalar(7);
    // god rays / DOF sample the composer depth: they must write buffer B -> one slot, three variants, at most one enabled
    const mkRays = () => new GodRaysEffect(camera, sunMesh, {samples: 60, density: 0.9, decay: 0.93, weight: 0.4, exposure: 0.35, clampMax: 1, resolutionScale: 0.5, kernelSize: KernelSize.SMALL, blur: true});
    const mkDof = () => new DepthOfFieldEffect(camera, {worldFocusDistance: 3, worldFocusRange: 1.5, bokehScale: 2, resolutionScale: 0.5});
    const rays = [mkRays(), mkRays()], dof = [mkDof(), mkDof()];
    const vRD = new EffectPass(camera, rays[0], dof[0]), vR = new EffectPass(camera, rays[1]), vD = new EffectPass(camera, dof[1]);
    [vRD, vR, vD].forEach((p) => { p.enabled = false; composer.addPass(p); });
    const mb = new MotionBlurEffect(dc.rt.texture); const mbPass = new EffectPass(camera, mb); composer.addPass(mbPass);
    const bloom = new BloomEffect({mipmapBlur: true, luminanceThreshold: 0.85, luminanceSmoothing: 0.2, intensity: 0.9, radius: 0.75});
    const grade = new GradeEffect(ink.rt.texture, dc.rt.texture);
    composer.addPass(new EffectPass(camera, bloom, grade));
    composer.addPass(new EffectPass(camera, new SMAAEffect({preset: hd ? SMAAPreset.HIGH : SMAAPreset.MEDIUM})));
    composer.setSize(w, h, false);
    return {sunMesh, composer, ink, ao, look, rays, dof, vRD, vR, vD, mb, mbPass, bloom, grade, hd};
  }, [gl, scene, camera, size.width, size.height]);   // eslint-disable-line
  React.useEffect(() => () => P.composer.dispose(), [P]);

  useFrame(() => {
    onBefore?.();
    const s = S.current, m = s.mood, cam = camera as THREE.PerspectiveCamera, w = size.width;
    cam.updateMatrixWorld(true);
    const projInv = cam.projectionMatrixInverse, camWorld = cam.matrixWorld;
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    // ---- look ----
    const L = P.look.u;
    L.projInv.value.copy(projInv); L.camWorld.value.copy(camWorld); L.camPos.value.copy(cam.position); L.viewProj.value.copy(vp);
    L.inkAmt.value = m.ink * ((LOOKCFG as any).INK_AMT ?? 1); L.inkPx.value = Math.max(1, w / 1080 * ((LOOKCFG as any).INK_PX ?? 1.0));   // optional per-video line weight (look.ts INK_PX / INK_AMT)
    setC(L.fogCol.value, m.fogCol); const fo = Math.max(1, s.cam.focus), far01 = Math.min(1, Math.max(0, (fo - 40) / 260));   // 0 = subject within 40 m, 1 = town-wide (300 m)
    L.fogD.value = m.fogD * (m.fogAuto > 0 ? Math.min(1, Math.max(0.35, 40 / fo)) ** m.fogAuto : 1); L.fogH.value = m.fogH;
    L.fogMax.value = m.fogMax * (m.fogAuto > 0 ? 1 - 0.4 * far01 * m.fogAuto : 1);   // long views keep haze but never white out L.camFar.value = cam.far;
    setC(L.skyTop.value, m.skyTop); setC(L.skyHor.value, m.skyHor); L.skyMix.value = m.skyMix;
    L.sunDir.value.copy(s.sunDir); setC(L.sunCol.value, m.sunCol); L.sunDisc.value = m.sunDisc; L.stars.value = m.stars; L.clouds.value = m.clouds;
    L.wet.value = m.wet; L.rain.value = m.rain; setC(L.rimCol.value, m.rimCol); L.rimI.value = m.rimI; L.t.value = s.rt;
    L.dbg.value = (LOOKCFG as any).LOOK_DEBUG_VIEW ?? (Number(process.env.REMOTION_LOOK_DBG) || 0);
    L.light.value = s.fx.light; setC(L.lightCol.value, s.fx.lightCol);
    const bt = s.fx.boom; L.tint.value.set(m.tint[0] * (1 + bt * 0.25), m.tint[1] * (1 + bt * 0.08), m.tint[2] * (1 - bt * 0.12));
    // ---- AO ----
    P.ao.configuration.intensity = 2.2 * m.ao / 1.2;
    // ---- sun disc (god-ray source) ----
    const sm = P.sunMesh, sk = Math.max(m.sunDisc, m.rays);
    sm.position.copy(cam.position).addScaledVector(s.sunDir, 160); sm.lookAt(cam.position);
    (sm.material as THREE.MeshBasicMaterial).color.setRGB(m.sunCol[0] * 3 * sk, m.sunCol[1] * 3 * sk, m.sunCol[2] * 3 * sk, THREE.LinearSRGBColorSpace);
    sm.visible = sk > 0.01;
    // ---- god rays: only when the sun is in (or near) frame ----
    tmpV.copy(cam.position).addScaledVector(s.sunDir, 100).project(cam);
    const onScreen = tmpV.z < 1 && Math.abs(tmpV.x) < 1.6 && Math.abs(tmpV.y) < 1.4 && s.sunDir.dot(cam.getWorldDirection(new THREE.Vector3())) > 0;
    const raysOn = m.rays > 0.01 && onScreen;
    for (const r of P.rays) (r as any).godRaysMaterial.uniforms.weight.value = 0.4 * m.rays;
    // ---- DOF (close-ups, from the take's focus distance and blur at infinity) ----
    const px = s.dof.px * (w / 1080), dofOn = px > 1.5;
    for (const d of P.dof) { const cm = (d as any).cocMaterial; cm.worldFocusDistance = s.dof.focus; cm.worldFocusRange = Math.max(0.35, s.dof.focus * 0.28); d.bokehScale = px / 6; }
    P.vRD.enabled = raysOn && dofOn; P.vR.enabled = raysOn && !dofOn; P.vD.enabled = dofOn && !raysOn;
    // ---- motion blur (gated) ----
    P.mbPass.enabled = s.blur > 0.01;
    if (P.mbPass.enabled) { const U = P.mb.u; U.projInv.value.copy(projInv); U.camWorld.value.copy(camWorld); U.prevViewProj.value.copy(s.prevViewProj); U.strength.value = s.blur; }
    // ---- bloom ----
    P.bloom.intensity = Math.min(2.2, m.bloomI + 0.9 * bt + 0.6 * s.fx.light);
    P.bloom.luminanceMaterial.threshold = m.bloomThr; P.bloom.luminanceMaterial.smoothing = 0.2;
    // ---- grade ----
    const G = P.grade.u;
    G.projInv.value.copy(projInv); G.camWorld.value.copy(camWorld); G.camPos.value.copy(cam.position);
    G.exposure.value = m.exposure * (1 + 0.2 * s.fx.light + 0.15 * bt);
    G.lift.value.set(...m.lift); G.warmSat.value = m.warmSat; G.camFar.value = cam.far; G.shTint.value.set(...m.shTint); G.gam.value.set(...m.gamma); G.gain.value.set(...m.gain);
    G.sat.value = m.sat; G.vib.value = m.vib; G.contrast.value = m.contrast; G.vignette.value = m.vignette; G.grain.value = m.grain; G.t.value = s.rt;
    const ks = s.keys; G.keyIso.value = ks.length ? 1 : 0;
    for (let i = 0; i < 4; i++) { const k = ks[i]; G.keys.value[i].set(k ? k.at[0] : 0, k ? k.at[1] : 0, k ? k.at[2] : 0, k ? k.r : 0); }
    G.over.value.set(1, 1, 1, 0);
    P.composer.render(1 / 30);
  }, 1);
  return <primitive object={P.sunMesh} />;
};
