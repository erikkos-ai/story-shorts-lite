"""snapcheck.py: find one-frame "snaps" inside shots (a head, pose or prop that jumps in one frame).

A snap is the glitch a reviewer finds most often: a pose or head turn that changes in 1-2 frames, or a whole
set that pops in. Cuts, whips and flashes are expected jumps, so pass the edit times with --cuts and the flash
times with --ignore; everything else that jumps is reported.

  uv run --with numpy python tools/snapcheck.py film.mp4 [--cuts cuts.json] [--ignore 21.08,47.26] [--fps 30]

Method: downscale every frame to 96x170 grey, take the mean absolute difference to the previous frame, and flag
frames whose difference is > 3.5x the median of the 15 frames around it AND above an absolute floor, unless it is
within 2 frames of a cut / ignore time. Look at every flagged time in a 30 fps strip before calling it fine.
"""
import argparse, json, subprocess, sys
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("film"); ap.add_argument("--cuts"); ap.add_argument("--ignore", default="")
ap.add_argument("--fps", type=float, default=30.0); ap.add_argument("--ratio", type=float, default=3.5)
ap.add_argument("--floor", type=float, default=5.0)
ap.add_argument("--whip", type=float, default=0.17)
a = ap.parse_args()

W, H = 96, 170
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.film, "-vf", f"fps={a.fps},scale={W}:{H},format=gray",
                      "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
d = np.r_[0, np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))]

skip = []
if a.cuts:
    c = json.load(open(a.cuts))
    skip += [float(x["t"] if isinstance(x, dict) else x) for x in (c if isinstance(c, list) else c.get("cuts", []))]
skip += [float(t) for t in a.ignore.split(",") if t.strip()]
near = lambda t: any(-a.whip <= t - s <= 2.0 / a.fps for s in skip)  # whips blur in up to --whip s before the cut

bad = []
for i in range(1, len(d)):
    lo, hi = max(1, i - 7), min(len(d), i + 8)
    med = float(np.median(np.r_[d[lo:i], d[i + 1:hi]])) if hi - lo > 1 else 0.0
    t = i / a.fps
    if d[i] > a.floor and d[i] > a.ratio * max(med, 0.5) and not near(t):
        bad.append((t, d[i], med))

for t, v, m in bad:
    print(f"  snap? {t:7.3f}s  jump {v:5.1f}  (around {m:4.1f})")
print(f"{a.film}: {len(fr)/a.fps:.1f}s, {len(bad)} possible snaps")
sys.exit(1 if bad else 0)
