# Premium look: API for video builders

Everything is declared in the video's `src/videos/<id>/look.ts`. All exports are optional. Without them you get the `day` mood, a 6-frame dissolve at every take cut, auto DOF on close-ups and the standard captions.

Times are either real seconds or **a take name** (`'storm'`). A take name resolves to that take's cut. Any number within 0.15 s of a cut snaps onto the cut.

```ts
import {flash, explosion, type MoodKey, type FxEvent} from '../../engine/look/moods';
```

## 1. MOODS: per-shot light and grade, animatable

```ts
export const MOODS: MoodKey[] = [
  {at: 'intro', mood: 'golden'},
  {at: 'street', mood: 'storm', o: {rain: 0.6}},                 // o = override any MoodState number/colour
  {at: 9.0, mood: 'night-fire', blend: 3, scene: {fire: [[2, 0, 9]]}},   // blend = cross-fade 3 s from the previous key (sunset)
  {at: 'hall', mood: 'interior-palace', scene: {
     windows: [{p: [-3.9, 1.75, -1.2], w: 1.3, h: 1.2, ry: 90, len: 7}],   // light shafts; ry = yaw of the normal INTO the room (deg)
     practicals: [{p: [0, 2.7, -2], i: 5, bulb: 0.07, flicker: 0.25}]}},  // ≤4 point lights; bulb = emissive sphere radius (blooms)
];
```

**Mood names:**

| Mood | Look |
|---|---|
| `day` | Base premium look |
| `golden` | Low warm sun 3/4 behind the subject, blue-violet fill, sun disc and god rays |
| `storm` | Dark blue-teal, rain, wet SSR sheen, cold rim, storm clouds |
| `night-fire` | Blue moon key and fill, stars, orange fire light from `scene.fire` |
| `interior-palace` | Warm window shafts from `scene.windows`, candles and chandeliers from `scene.practicals`, dust motes |
| `explosion` | Smoky orange aftermath palette |

**Sun direction.** By default the sun is camera-relative: `sunAz` is measured from "straight behind the subject", using the take's first key az, so it stays fixed for the whole take. Use `scene.sunAzWorld` (degrees, camera-az convention) to pin it in world space. In street canyons, a sun behind the facades shadows the whole sidewalk.

**Scene lights.** `scene` is switched with its key, not lerped. `scene.dustAt` sets the centre of the dust-mote volume.

**Round-2 mood fields** (set them in `o`, per take if needed):

| Field | Default | What it does |
|---|---|---|
| `fogD`, `fogH` | per mood | Fog density per metre and height falloff. Town scale (300 m views) wants `fogD` 0.003–0.007 and `fogH` about 0.05. |
| `fogAuto` | 1 | Thins the fog on far-focus shots (`fogD` × clamp(40 / focus, 0.35..1)) and lowers `fogMax` by up to 40 % at 300 m focus. Set 0 to use `fogD` exactly. |
| `fogMax` | 0.85 | Maximum fog mix. Beyond about 80 m the haze no longer thins with height, so distant hills take the fog colour. |
| `fillScale` | 1 | Multiplies fill, ambient and moon light. Use it for interiors inside an exterior mood, for example the glassworks at night: `o: {fillScale: 0.3}`. |
| `warmSat` | 1 (golden 0.78) | Below 1, damps the saturation of large red-orange planes. |
| `shTint` | 1,1,1 | Display-space tint of shadows and mids. Golden pushes these cool; night pushes them to ultramarine. |

**Far plane.** Geometry near the camera far plane (beyond 55–97 % of it) dissolves into the sky colour of its own ray, so ridges meet the sky cleanly.

**Golden haze.** The golden default fog is `#c9c08c` at 0.008: a soft warm haze that keeps distant greens and blues.

**Sky mask.**
- Sky = depth at the camera far plane (nothing drawn there), or a sky backdrop object.
- A sky backdrop object is either `mesh.userData.sky = true`, or an unfogged `MeshBasicMaterial` that is back-sided or larger than 60 m.
- Distance is NOT used: far geometry such as the town, hills or an explosion is fogged and inked, never painted over.

**Night amount.** Keep exporting `MOOD(f)` (0..1) for kits that dim their window daylight at night.

## 2. FX: global light events

```ts
export const FX: FxEvent[] = [
  flash(4.9, 1.0, '#dfe8ff'),            // lightning: lights the whole scene (lights, sky, rain, character tint)
  flash(5.5, 0.6),                       //   envelope per frame: 1, .5, .85 (re-strike), .3, .12, .05
  explosion(12.8, [-14, 2, 12], 1.2),    // orange point flash at a world point, falloff, decays over 1.2 s; bloom up
];
```

`FLASHES` from `takes.ts` are turned into lightning strikes automatically. Pair an explosion with a `KICKS` entry for camera shake.

## 3. TRANSITIONS

```ts
export const TRANSITIONS = [
  {at: 'street', kind: 'dissolve'},              // default 6 frames, centred on the cut
  {at: 'night', kind: 'dissolve', frames: 10},   // 8–10 for time skips
  {at: 'boom', kind: 'whip', dir: 1, ang: 0.5},  // 4+4 frames of yaw (rad) with reprojected directional blur
  {at: 'strike', kind: 'flash'},                 // white-blue flash-cut (lightning)
  {at: 'punch', kind: 'cut'},
] as const;
```

- **Two-sided kinds.**
  - `dissolve`: cross-fade.
  - `dip`: luminance dip through dark, with no double exposure; good for time skips.
  - `wipe`: soft directional wipe. `dir` 1 = left→right, -1 = right→left, 2 = top→bottom, -2 = bottom→top.
  - `auto`: a dissolve, unless both sides show a big face (≥ 6 % of frame height) in the same screen area, in which case it becomes a wipe.
- **Ghost guard.** A plain `dissolve` gets the same guard. Pass `guard: false` to force a true cross-fade.
- **Default.** If `TRANSITIONS` is missing, every take cut is `auto`.
- If `TRANSITIONS` is present, any cut it does not list is a hard cut.
- **Dissolves.** Both takes render in their own canvas with their own mood. The outgoing camera keeps its velocity past the cut, and the incoming camera starts moving before it.
- **Cut times.** Every `at` must be a take cut, so use take names.

## 4. CAPTIONS: placement

```ts
export const CAPTIONS = [
  {from: 'gap', to: 'next', avoid: [x, y, z], r: 0.3},   // keep this world point (radius m) clear
  {from: 12.0, to: 13.5, y: 0.78},                        // pin the height (fraction of frame height)
  {from: 'title', to: 'intro', hide: true},
];
```

- **Fixed style.** 1–3 words, heavy white, dark outline, centred at about 70 % height.
- **What the solver keeps clear.** Every on-stage head and every `KEYS` object is avoided automatically, together with any `avoid` points.
- **How it moves.** It tries 70 %, then 79 %, then 60 %, then 30 %. It decides once per caption chunk, so a caption never jumps mid-phrase.

## 5. FOCUS: depth of field

- **Automatic.** DOF turns on for MCU, CU and ECU, using the take's blur-at-infinity (`Setup.dof`, px at 1080). The focus distance is the camera-to-subject distance.
- **Override:**

```ts
export const FOCUS = [
  {from: 3.0, to: 4.5, focus: [x, y, z]},                          // focus on a world point
  {from: 5.0, to: 5.6, focus: (rt) => 2 + (rt - 5) * 4, px: 20},   // rack focus (function of real seconds)
  {from: 'wide', to: 'next', px: 0},                               // force off
];
```

## 6. KEYS: key-object isolation (up to 4 at a time)

```ts
export const KEYS = [{from: 'mechanism', to: 'payoff', at: [x, y, z], r: 0.6}];
```

- **Isolation.** Inside the sphere: +10 % saturation. Outside it: −8 % saturation and −5 % value.
- **Captions.** Captions avoid a key object automatically.

## 7. Debug

```ts
export const LOOK_DEBUG = true;
```

This draws the frame number, transition, camera speed (%W/s), motion-blur strength and DOF on the frame.

`LOOK_DEBUG_VIEW = 1 | 3 | 4` replaces the image with a diagnostic view: 1 = distance, 3 = character mask (red) and sky mask (green), 4 = ink normals.

## The chain (fixed, in order)

1. Scene render.
2. Ink buffer: set normals and depth, characters excluded.
3. N8AO in plum `#2a1b3d`.
4. Look pass: outlines about 2 px at 1080 (colour = surface × 0.22 mixed toward `#1b1640`), height fog, sky recolour, sun glow, stars and clouds, wet SSR, rain, cold rim, tint.
5. God rays (sun on screen) and DOF.
6. Motion blur by camera reprojection. It is gated: off below 250 %W/s and full at 350 %W/s and above.
7. Bloom (per mood: threshold 0.85, intensity 0.9 day / 1.4 night, ramped up by flashes).
8. Grade: ACES on the set only (faces skip ACES, so white stays white), lift/gamma/gain, saturation ×1.2 + vibrance, S-contrast, key isolation, vignette (0.25 day / 0.45 night and interior), grain 0.012.
9. SMAA.

**Characters.**
- They take the mood tint: bodies about 70 %, faces only 20 % (the rig's existing rule).
- Lightning and explosions add to that tint.
- They always get a plum contact shadow.
- The toon ramp is tinted for every `MeshToonMaterial`: violet shadow, mid, warm lit.

**Layers.**
- Layer 0 = sets (inked).
- Layer 3 = characters (not inked).
- Layer 5 = FX meshes (`LAYER_FX` in `look/post.ts`): never inked. Put glow sprites and additive VFX there.
