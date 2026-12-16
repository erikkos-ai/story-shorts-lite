# Example: "the iron rod on the barn" (67 s, storm-town kit)

Film code: `src/videos/lightning/`. Narration: `script.txt` here, voice script with beat markers: `src/videos/lightning/script.json`.
Render it: `bash tools/make.sh lightning`.

How each beat of the formula (`references/STORY-FORMULA.md`) became a picture. Beat = the `[name]` marker in
script.json = the take / shot name in `takes.ts`, `stage.ts` and `look.ts`.

| Beat | Formula step | Line (starts with) | On screen / camera |
|---|---|---|---|
| rod, rodwide | hook: material + shape | "He nailed an iron rod..." | inventor on the barn roof hammering the rod -> push to the rod -> cut to the wide barn on its hill |
| insult | conflict | "...an insult to God." | priest at the gate glaring up, slow push as he thrusts the crucifix at the sky on "God" |
| bells, ringing, belfry | "You see," + the world's rule | "You see, when a storm rolls in..." | crane down from the clouds onto the town, push to the belfry; the ringer hauls the wet rope |
| anatomy | the hero's way, in parts | "But his barn just has one iron rod..." | barn corner: rod -> wire along the ridge -> down the wall -> a soil cut-away showing the buried end |
| mock, titters | mockery (quoted line, lip-sync) | "The priest marches over..." | two-shot at the barn door for the quote, cut to the fence line laughing |
| storm1, section1, louder, flat, yell | escalation 1 | "First storm..." | bolt hits the belfry, cut-open tower, glow runs down the wet rope into the ringer, he lands flat; "Ring louder!" |
| storm2, storm2barn, warm | escalation 2 | "Second storm..." | steeple on fire; whip to the barn: bolt hits the rod, glow goes to the ground; inventor shrugs, sipping |
| laugh2, laughers, cellar, powder 1-4 | escalation 3 set-up | "And the town laughs even harder..." | grey morning, laughing group, priest at the cellar doors, the vault fills with kegs in three jump cuts -> 90 TONS |
| storm3 | the disaster | "Third storm..." | bolt into the spire, fireball from the church base, smoke, rise over the roofs |
| standing, barnview | result first | "When the smoke clears..." | truck up the rubble street past the stunned townsfolk -> the barn intact in the sun -> tilt up to the rod |
| lazy, rope, rope2, rodslide, gutter | "You see," + reason + one comparison | "You see, lightning is lazy..." | night replay of both paths side by side: rope -> ringer, rod -> wire -> dirt; drainpipe next to the wire for "gutter" |
| priest, church, churchwide | ending echoes the hook | "And the priest? He came back..." | priest trudges up, the rod changes hands, then the priest on the spire hammering a rod (mirror of the first shot) |

Sound: the voice, a soft minor bed made in code (`tools/bed.py`), no hit effects. Captions: lowercase Baloo 2, 1-3 words.
