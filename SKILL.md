---
name: story-shorts-lite
description: (Free starter version) Make a 55-70 s vertical animated story Short in the "2D cartoon characters in a 3D world" style - flat cut-out characters with lip-sync and acting in a toon-shaded 3D town, continuous camera takes, captions, a free voice (edge-tts) and a mix where the voice is always on top. three.js + react-three-fiber + Remotion, rendered on your own computer. No API keys, no AI video. Use when someone wants an animated history/science story Short, a "cartoon characters in a 3D world" Short, or says "use the story shorts skill".
---

# Story Shorts (free starter)

This is the free starter version. The full skill (more set kits and worlds, more finished films, the style study
behind every rule, the agent team, the harsh judge loop, the studio voice route and every update) is in the
AI Creator Engine community: https://erikkos.com

One story in, one finished 9:16 Short out: script -> free voice + word timings -> staging (who stands where, acting,
lip-sync) -> camera takes -> light and mood -> gates -> render -> sound mix -> look at the frames.
`SKILL` = this folder. Worked example: `src/videos/lightning/` ("the iron rod on the barn", 67 s, storm-town kit).
Read `references/STORY-FORMULA.md` and `examples/lightning/BEATS.md` before you write anything.

## 0. Setup (first time only)
```bash
cd SKILL && npm install
```
Also needs Node 20+, `ffmpeg` and `uv` (Mac: `brew install node ffmpeg uv`; Windows: `winget install OpenJS.NodeJS ffmpeg astral-sh.uv`).
Test: `bash tools/make.sh lightning` -> `out/lightning_preview.mp4` (540x960; about 2-4 min on a laptop).
Windows: run it in Git Bash, or run the same lines by hand in PowerShell with `$env:VIDEO="lightning"`.

## What's inside
| Path | What it is |
|---|---|
| `src/engine/chars/` | 20+ cut-out characters, 16+ expressions, 60+ acting poses, walk, props in the drawn hand, lip-sync from word timings |
| `src/engine/camera/` | continuous camera takes: keys that land on a word's stressed syllable, push / pull / crane / arc / whip / fly, framing solver |
| `src/engine/look/` | toon ramp, moods (day, golden, storm, night-fire ...), flashes, explosions, transitions, grading (`LOOK-API.md`) |
| `src/engine/kits/stormtown/` | the set kit: an old hill town, church + bell tower, barn, yard, powder vault, rain, bolts, fire, smoke |
| `src/engine/check/` | the gates: camera inside walls, faces cut by the frame, people through people, floating feet, shake |
| `src/engine/render/` | the Remotion composition, captions, post |
| `src/videos/lightning/` | the example film: `script.json`, `timeline.ts` (generated), `stage.ts`, `takes.ts`, `set.tsx`, `look.ts`, `geo.ts`, `solids.ts` |
| `tools/` | `voice.py` (free voice + timeline), `make.sh` (one command), `bed.py` (music made in code), `mix.py`, `soundcheck.py`, `snapcheck.py`, `sheet.py` |

## The first render is a DRAFT
A one-pass render scores about 5/10. With a one-line prompt: do every step yourself, show the user the script
(step 1) before building, then keep going. Render, look at the frames (step 7), fix, render again, at least twice,
before you show a video. Tell the user which version they are looking at and what is still off.
This starter has ONE world (the storm town). If the story needs a different place, build it as a new kit in
`src/engine/kits/<name>/` first, at the detail level of `stormtown/` (layered sets, real silhouettes, props, wear;
plain boxes fail), or rewrite the story so it happens in an old town.

## 1. Story (read `references/STORY-FORMULA.md`)
Hook names the object by its material and shape -> the town mocks it in short quoted lines -> it gets worse three
times -> the result first, then "You see," + the reason with one everyday comparison -> the ending echoes the hook.
145-250 words at 3.3-3.8 words a second. True stories: a facts list at the top; every date, number and sign on screen
matches the facts AND the voice. Original stories only; respect real tragedies (dry is fine, jokes about victims are not).
Every sentence must be drawable: if you can't say what's on screen for a line, rewrite it.

## 2. Voice + timeline (free)
Copy `src/videos/lightning/` to `src/videos/<id>/` and write its `script.json`: one line per beat, `[beat]` before the
first word of each beat (beat names = the shot names stage/takes/look use). For a new story leave out `"at"`.
```bash
uv run --with edge-tts python tools/voice.py src/videos/<id>/script.json
```
-> `public/<id>/voice.wav`, `public/<id>/words.json` and `src/videos/<id>/timeline.ts` (WORDS, CAPS, SHOT_REAL ...).
It prints each line's start/end and the pace: aim for 3.3-3.8 words/s (`"rate": "+12%"` speeds it up).
Voices: `en-US-AndrewNeural` (default), `en-US-GuyNeural`, `en-US-ChristopherNeural`, `en-GB-RyanNeural`.
Run it again after any script change; never edit `timeline.ts` by hand.

## 3. Staging (`stage.ts`)
`stage(f)` returns who is where on frame `f`: `{who, p: [x, y, z], ...seq(f, [[frame, act, expr], ...]), gaze, say}`.
- Time from the words: `w('barn')`, `w('rod', {after: 11})` (`after` = seconds, skips earlier uses of the word).
- Lip-sync only on quoted lines: `sayRange(WORDS_REAL, '"You', 'bell?"', {after: 16.8})`. The narrator is nobody:
  no mouth moves on narration; close the mouth the frame after the quote.
- Props live in the drawn hand (`prop`), never as a world object at a hand position. Same hand all film.
- Every reaction needs a cause on screen. Hold each mouth shape 3+ frames; no random per-frame jitter.

## 4. Camera (`takes.ts`)
One take per act, keys landing on words: `key(w('town'), ...)` or the example's `pv(at, from, lookAt, fov, {move, dur, creep})`.
- Keys inside one take always glide. A hard cut = a new take (+ `{at: 'name', kind: 'cut'}` in look.ts TRANSITIONS).
- Plan continuous takes from the start: one set + one camera path per act, cut only between acts. A clean cut beats
  a glitchy glide; blend every pose change over 8+ frames when you join shots.
- Never an empty frame: the hero is in frame and readable on every word. The camera never goes through a body or wall.

## 5. Set + look (`set.tsx`, `geo.ts`, `look.ts`)
`set.tsx` places the kit (`StormTown`, `Barn`, `Bells`, `Rain`, `Bolt`, `Fire`, `Explosion`, `Smoke` ...) and time-driven FX.
`look.ts`: `MOODS` per take (`mk('storm1', 'storm')`), `FX` flashes/explosions on their cause's frame, `CAPTION_STYLE`.
See `src/engine/look/LOOK-API.md`. Effects start on the frame their cause arrives (glow after the bolt, never before).
Offset coplanar boxes by 4 cm or more (else black speckles in HD). Paper and signs must read white/cream.

## 6. Gates, render, sound (one command)
```bash
bash tools/make.sh <id>            # 540x960 preview
bash tools/make.sh <id> Video 3    # 1080x1920
```
It runs: voice (if missing) -> gates (nothing renders while a hard gate fails; `out/<id>_gates.txt`) -> Remotion
render -> `bed.py` music bed -> `mix.py` (voice on top, music 12.5 LU under and ducked, -14 LUFS) -> length check
-> black-frame check. The first gates run on a new film reports many errors, mostly false alarms: fix the real ones,
waive the false ones in `solids.ts` `GATE_WAIVERS` with a reason (see the example).
Sound effects (optional): `src/videos/<id>/cues.json` `[{"file": "door.wav", "t": 12.3, "cls": "foley"}]` with sounds
the user owns. `script.json` `"bed_args": ["--mood", "minor", "--swell", "41.6"]` tunes the bed.

## 7. Look at it (the part nobody can skip)
```bash
uv run --with numpy python tools/snapcheck.py out/<id>_preview.mp4      # one-frame pops inside shots
uv run --with numpy python tools/soundcheck.py out/<id>_preview.mp4 --words public/<id>/words.json --voice public/<id>/voice.wav
uv run --with numpy --with pillow python tools/sheet.py out/<id>_preview.mp4 out/sheet   # contact sheets + motion.txt, then LOOK
```
Check by eye, full size: what's on screen = what's being said; props are in a hand from the start of the shot;
physics in the right order; nothing a viewer can't name; nobody floats or walks through anything; faces never under a
caption; the last frame matches frame 0 so it loops. Fix, render, look again. Tell the user what you caught.

## Sound rules (hard)
- The voice is always the loudest thing. No sound on cuts, transitions or text.
- Nothing that sounds like a gunshot; no whoosh/impact/pop/click "hits" (`mix.py` drops them). No clicky percussion.
- Never build effects from raw noise in code. Fewer sounds is better: 6-10 real story sounds in 60 s, or none.
- Never play audio on the user's computer to check it: use `tools/soundcheck.py` and ffmpeg.

## Captions
Lowercase, rounded heavy sans (Baloo 2, `public/fonts`), white with a thin dark outline, 1-3 words at a time, at about
70 % height (above the Shorts buttons), never over a face. Not Impact, not ALL CAPS. Set in `look.ts` `CAPTION_STYLE`.
