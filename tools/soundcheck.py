# soundcheck.py: check a finished mix WITHOUT listening (never play sound on the user's computer).
#   uv run --with numpy python tools/soundcheck.py out/final.mp4 [--words public/<id>/words.json] [--voice public/<id>/voice.wav] [--cuts cuts.json]
# Fails (exit 1) on the things that make a Short hard to listen to:
#   - harsh seconds: high-frequency share far above the voice's own (sharp effects, cracks, clicks)
#   - sudden hits: 50 ms peaks 3x louder than the half second before, outside the voice's own words
#   - sounds on cuts: a jump in level within 80 ms of a cut time (cuts.json = list of seconds)
#   - silence holes: any gap quieter than -50 dB longer than 0.4 s before the last word
#   - too loud: any 50 ms above -9 dBFS RMS
#   - effects louder than the voice: any 400 ms window between words louder than the median speech level
import sys, json, subprocess, argparse
import numpy as np

ap = argparse.ArgumentParser(); ap.add_argument("media"); ap.add_argument("--words"); ap.add_argument("--cuts"); ap.add_argument("--voice", help="the raw voice file: hits where the voice itself is loud are ignored")
a = ap.parse_args(); SR = 16000
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", a.media, "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"],
                                 capture_output=True, check=True).stdout, np.int16).astype(float) / 32768
dur = len(x) / SR; W = json.load(open(a.words)) if a.words else []
if isinstance(W, dict): W = W.get("words", [])
ws = [(w.get("s", w.get("t")), w["e"]) for w in W]
last = ws[-1][1] if ws else dur
def in_word(t, pad=0.03): return any(s - pad <= t <= e + pad for s, e in ws)
db = lambda v: 20 * np.log10(v + 1e-9)
problems = []
# 1. harsh seconds
spec_hi = []
for s in range(int(dur)):
    seg = x[s * SR:(s + 1) * SR]; f = np.abs(np.fft.rfft(seg)); fr = np.fft.rfftfreq(len(seg), 1 / SR)
    spec_hi.append(f[fr > 5000].sum() / (f.sum() + 1e-9))
med_hi = float(np.median(spec_hi))
for s, h in enumerate(spec_hi):
    if h > max(0.27, 2.0 * med_hi): problems.append(f"harsh second {s}-{s + 1}s: hi-freq share {h:.2f} (median {med_hi:.2f})")
# 2. sudden hits outside words
h = int(0.05 * SR); pk = np.array([np.abs(x[i:i + h]).max() for i in range(0, len(x) - h, h)])
vpk = None
if a.voice:
    v = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", a.voice, "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"],
                                     capture_output=True, check=True).stdout, np.int16).astype(float) / 32768
    vpk = np.array([np.abs(v[i:i + h]).max() for i in range(0, len(v) - h, h)]); vpk = vpk / (vpk.max() + 1e-9)
for i in range(10, len(pk)):
    t = i * 0.05
    voiced = vpk is not None and i < len(vpk) and vpk[max(0, i - 1):i + 2].max() > 0.2
    if pk[i] > 3 * np.median(pk[i - 10:i]) and pk[i] > 0.25 and not voiced and not in_word(t, pad=0.12): problems.append(f"sudden hit at {t:.2f}s ({db(pk[i]):.0f} dB)")
# 2b. loudness ceiling: in a -14 LUFS mix the compressed voice tops out near -11 dBFS RMS per 50 ms; anything above -9
#     is a boosted/limited effect (a short sound gain-matched by the mixer's 400 ms meter gets pushed far too loud)
for i in range(0, len(x) - h, h):
    rv = db(np.sqrt((x[i:i + h] ** 2).mean()))
    if rv > -9: problems.append(f"too loud at {i / SR:.2f}s ({rv:.1f} dBFS RMS per 50 ms; the voice peaks near -11)")
# 3. sounds on cuts
if a.cuts:
    for c in json.load(open(a.cuts)):
        i = int(c / 0.05)
        if 2 <= i < len(pk) - 2 and pk[i:i + 2].max() > 2.2 * pk[i - 2:i].max() and pk[i:i + 2].max() > 0.15 and not in_word(c):
            problems.append(f"sound on the cut at {c:.2f}s")
# 4. silence holes
w = int(0.1 * SR); r = np.array([np.sqrt((x[i:i + w] ** 2).mean()) for i in range(0, len(x) - w, w)]); run = 0
for i, v in enumerate(r):
    t = i * 0.1
    if db(v) < -50 and t < last: run += 1
    else:
        if run >= 4: problems.append(f"silence hole {t - run * 0.1:.1f}-{t:.1f}s")
        run = 0
# 5. effects louder than the voice
if ws:
    w4 = int(0.4 * SR); speech = [db(np.sqrt((x[int(s * SR):int(e * SR)] ** 2).mean())) for s, e in ws if e - s > 0.15]
    sp = float(np.median(speech))
    for i in range(0, len(x) - w4, w4 // 2):
        t = i / SR
        if not in_word(t + 0.2, pad=0.15):
            lv = db(np.sqrt((x[i:i + w4] ** 2).mean()))
            if lv > sp + 1: problems.append(f"effect louder than the voice at {t:.1f}s ({lv:.0f} dB vs speech {sp:.0f} dB)")
print(f"{a.media}: {dur:.1f}s, {len(problems)} problems")
for p in problems: print("  -", p)
sys.exit(1 if problems else 0)
