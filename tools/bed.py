#!/usr/bin/env python3
"""bed.py - a soft music bed made in code (free, no samples, no API): warm pad chords + a plucked bass, no drums.

    uv run --with numpy python tools/bed.py out/bed.wav --dur 67.1 [--mood minor|major] [--root 50] [--bpm 84] [--swell 41.6]

- No percussion, no noise, no clicks: every note fades in (>= 20 ms) and out (>= 120 ms).
- --swell T: the bed thins out 2 s before T and comes back fuller after it (use it on the film's biggest moment).
- tools/mix.py sets its level under the voice (12.5 LU) and ducks it while words are spoken.
"""
import argparse, wave
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('--dur', type=float, required=True)
ap.add_argument('--mood', default='minor'); ap.add_argument('--root', type=int, default=50)   # MIDI note (50 = D3)
ap.add_argument('--bpm', type=float, default=84); ap.add_argument('--swell', type=float, default=None)
a = ap.parse_args()
SR = 48000; N = int((a.dur + 1.0) * SR)
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
# i - VI - III - VII (minor) or I - V - vi - IV (major): four bars per loop, one chord per bar
PROG = {'minor': [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]],
        'major': [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]]}[a.mood]
bar = 4 * 60 / a.bpm
L = np.zeros(N); R = np.zeros(N)


def note(f, t0, d, amp, bright=0.25, pan=0.0, att=0.6, rel=1.2):
    s = int(t0 * SR); n = int((d + rel) * SR)
    if s >= N: return
    n = min(n, N - s); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + bright * np.sin(2 * np.pi * 2 * f * t + 0.3) + bright * 0.4 * np.sin(2 * np.pi * 3 * f * t + 1.1)
    x *= 1 + 0.004 * np.sin(2 * np.pi * 5.1 * t)                       # slow chorus-ish wobble
    e = np.minimum(1, t / max(0.02, att)) * np.where(t < d, 1.0, np.exp(-(t - d) / (rel / 4)))
    e[-int(0.12 * SR):] *= np.linspace(1, 0, int(0.12 * SR))            # always end on zero
    L[s:s + n] += x * e * amp * (1 - pan) / 2; R[s:s + n] += x * e * amp * (1 + pan) / 2


k = 0; t = 0.0
while t < a.dur + 0.5:
    ch = PROG[k % 4]
    thin = a.swell is not None and a.swell - 2.0 <= t < a.swell
    for i, iv in enumerate(ch):                                       # pad: three voices, spread left/right
        note(hz(a.root + 12 + iv), t, bar * 0.98, 0.10 if not thin else 0.05, bright=0.2, pan=(i - 1) * 0.5, att=0.9, rel=1.6)
    if not thin:                                                      # bass: soft pluck on beats 1 and 3
        for b in (0, 2):
            note(hz(a.root - 12 + ch[0] % 12 - (12 if ch[0] % 12 > 6 else 0)), t + b * bar / 4, bar / 4 * 1.6, 0.16, bright=0.1, att=0.02, rel=0.6)
    if a.swell is not None and t >= a.swell:                          # after the big moment: a high line joins
        note(hz(a.root + 24 + ch[2]), t + bar / 2, bar / 2, 0.035, bright=0.1, att=0.4, rel=1.0)
    t += bar; k += 1

x = np.stack([L, R], 1)
fade = np.ones(N); fi, fo = int(1.5 * SR), int(2.5 * SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
x *= fade[:, None]; x /= np.max(np.abs(x)) + 1e-9; x *= 0.5
with wave.open(a.out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
print(f'bed -> {a.out} ({a.dur:.1f} s, {a.mood}, root {a.root}, {a.bpm:.0f} bpm)')
