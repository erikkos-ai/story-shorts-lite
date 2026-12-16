#!/bin/bash
# make.sh <film> [Preview|Video] [concurrency]  ->  out/<film>_<preview|full>.mp4      (run from anywhere)
#   bash tools/make.sh lightning               # 540x960 preview (fast test)
#   bash tools/make.sh lightning Video 3       # 1080x1920
# voice (if missing) -> gates -> picture (Remotion, muted) -> music bed + mix -> mux -> length + black-frame check
set -e
cd "$(dirname "$0")/.."
ID=${1:?film id = folder name in src/videos}; COMP=${2:-Preview}; CC=${3:-2}
D=src/videos/$ID; [ -f "$D/script.json" ] || { echo "no $D/script.json"; exit 1; }
[ "$COMP" = "Video" ] && SUF=full || SUF=preview
OUT="out/${ID}_${SUF}"; START=$(date +%s); mkdir -p out
export VIDEO=$ID

# 1. voice + word timings + timeline.ts (only when missing: delete public/<id>/voice.wav to remake it)
[ -f "public/$ID/voice.wav" ] || uv run -q --with edge-tts python tools/voice.py "$D/script.json"

# 2. gates: nothing renders while a hard gate fails
npx tsx --tsconfig "$D/tsconfig.json" src/engine/check/gates.ts > "out/${ID}_gates.txt" 2>&1 || { tail -40 "out/${ID}_gates.txt"; echo "GATES FAILED (full list: out/${ID}_gates.txt)"; exit 1; }
tail -3 "out/${ID}_gates.txt"

# 3. picture (muted: the sound is mixed separately)
npx remotion render src/index.ts "$COMP" "$OUT.silent.mp4" --codec h264 --muted --concurrency="$CC" --gl=angle --timeout=120000 --log=error

# 4. sound: code-made bed + the mix (voice on top, -14 LUFS). Effects go in src/videos/<id>/cues.json (optional).
DUR=$(python3 -c "import re;print(re.search(r'VOICE_END = ([\d.]+)',open('$D/timeline.ts').read()).group(1))")
END=$(python3 -c "import re;print(re.search(r'END_REAL = ([\d.]+)',open('$D/timeline.ts').read()).group(1))")
BED=$(python3 -c "import json;print(' '.join(json.load(open('$D/script.json')).get('bed_args', [])))")
uv run -q --with numpy python tools/bed.py "out/${ID}_bed.wav" --dur "$DUR" $BED
CUES="$D/cues.json"; [ -f "$CUES" ] || { CUES="out/${ID}_nocues.json"; echo "[]" > "$CUES"; }
TAIL_AT="$END" python3 tools/mix.py "public/$ID/voice.wav" "out/${ID}_bed.wav" "$CUES" "out/${ID}_mix.wav"

# 5. mux + checks
ffmpeg -y -loglevel error -i "$OUT.silent.mp4" -i "out/${ID}_mix.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k \
  -af apad -t "$DUR" -movflags +faststart "$OUT.mp4"
rm -f "$OUT.silent.mp4"
GOT=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT.mp4")
python3 -c "import sys; g,w=$GOT,$DUR; sys.exit(f'ERROR: film is {g:.2f}s, timeline is {w:.2f}s') if abs(g-w)>0.2 else print(f'length ok: {g:.2f}s (timeline {w:.2f}s)')"
BLACK=$(ffmpeg -hide_banner -i "$OUT.mp4" -vf blackdetect=d=0.03:pix_th=0.06 -an -f null - 2>&1 | grep -c black_start || true)
[ "$BLACK" = "0" ] && echo "black frames: none" || echo "WARNING: $BLACK black stretch(es): ffmpeg -i $OUT.mp4 -vf blackdetect=d=0.03:pix_th=0.06 -an -f null -"
echo "done -> $OUT.mp4 in $(( $(date +%s) - START )) s"
