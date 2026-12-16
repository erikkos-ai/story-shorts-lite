# mix.py: the sound mix as one ffmpeg recipe. The voice is always on top.
#   python3 tools/mix.py voice.wav music.wav cues.json out.wav [--stems DIR]
#   music.wav: any soft bed (tools/bed.py makes one in code), or "none" for voice + cues only
# cues.json: [{"file": "door.wav", "t": 12.3, "cls": "foley|amb|stinger", "under": 14}, ...]   ([] = no effects)
# Levels are set by the MEASURED loudness of each file (not by blind dB offsets), so an effect file that comes out hot
# can never sit over the voice. All targets are relative to the voice at -14 LUFS.
import json, re, subprocess, sys, pathlib, tempfile

V_TARGET = -14.0          # voice stem, integrated LUFS
MUSIC_UNDER = 12.5        # music integrated this many LU under the voice
SFX_PEAK_UNDER = {        # peak momentary (400 ms) loudness of each cue, LU under the voice
    "hit": 10.0,          # NOT USED: hits are dropped in main() (no whoosh/impact/pop on words)
    "foley": 14.0,        # car pass, laugh, footsteps, a door while someone talks
    "amb": 24.0,          # rain / wind / crowd / room tone loops (kept under the music)
    "stinger": 6.0,       # only in a speech gap >= 0.4 s or after the last word
}
AMB_MAX_S = 4.0           # ambience loops: longer beds get faded down to 'amb' level after this many seconds


def measure(path, filt="anull"):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-af", f"{filt},ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r)[-1])
    M = [float(x) for x in re.findall(r"M:\s*(-?[\d.]+)", r)]
    return I, max(M) if M else I


def vo_chain():
    # HPF rumble, small mud cut, presence + air lift, de-ess, 2-stage leveling (keeps the speech level even), dry (no reverb).
    return ("highpass=f=80:poles=2,equalizer=f=300:t=q:w=1:g=-2,equalizer=f=3500:t=q:w=1.2:g=1.5,"
            "highshelf=f=10000:g=1,deesser=i=0.7:m=0.6:f=0.45,"
            "acompressor=threshold=-24dB:ratio=3:attack=5:release=80:makeup=4dB:knee=4,"
            "acompressor=threshold=-12dB:ratio=6:attack=1:release=40:knee=2,"
            "aformat=sample_rates=48000:channel_layouts=stereo")


import os
# DUCKS="21.08,47.26": a "suck-out" before each big hit (flash): the music fades down over 0.5 s to -14 dB right
# before the hit, stays down 1.2 s after it, then comes back over 1.5 s. No sound is added.
def duck_expr():
    ts = [float(t) for t in os.environ.get("DUCKS", "").split(",") if t.strip()]
    if not ts: return ""
    parts = []
    for t in ts:
        a, b, c = t - 0.5, t + 1.2, t + 2.7
        parts.append(f"if(between(t,{a:.2f},{t:.2f}),1-0.8*(t-{a:.2f})/0.5,if(between(t,{t:.2f},{b:.2f}),0.2,if(between(t,{b:.2f},{c:.2f}),0.2+0.8*(t-{b:.2f})/1.5,1)))")
    return ",volume='" + "*".join(parts) + "':eval=frame"
TAIL_AT = 999.0   # music lifts ~+9 dB from here (end hold after the last word)

# Hard rule: no whoosh / impact / pop "hits" on words or transitions, no clicks, nothing gun-like.
# Only real story sounds (foley), short ambience and a closing stinger are mixed; everything else is dropped here.
BANNED = re.compile(r"whoosh|swoosh|swish|impact|hit|punch|pop|tick|click|gun|shot|bang|crack|boom|slam|riser|transition", re.I)


def allowed(c):
    if c.get("cls", "hit") == "hit": return False
    return not BANNED.search(pathlib.Path(c["file"]).stem)


def main(vo, music, cues_p, out, stems=None):
    cues_all = json.load(open(cues_p))
    cues = [c for c in cues_all if allowed(c)]
    for c in cues_all:
        if not allowed(c): print(f"dropped SFX cue (no hits/whooshes/bangs): {c.get('cls', 'hit')} {pathlib.Path(c['file']).name} @ {c.get('t')}")
    tmp = pathlib.Path(tempfile.mkdtemp())
    # 1. voice: process, then linear gain to -14 LUFS
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", vo, "-af", vo_chain(), str(tmp / "vo_p.wav")], check=True)
    vI, _ = measure(tmp / "vo_p.wav"); vg = V_TARGET - vI
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(tmp / "vo_p.wav")], capture_output=True, text=True).stdout)
    # 2. music: measured gain to (voice - 20 LU), carve 2-4 kHz, gentle sidechain (3-4 dB) so it breathes in gaps
    if music == "none":   # no bed: a silent stereo track keeps the graph the same
        music = str(tmp / "silence.wav"); mg = 0.0
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", f"{dur + 1:.2f}", music], check=True)
    else:
        mI, _ = measure(music); mg = (V_TARGET - MUSIC_UNDER) - mI
    ins = ["-i", str(tmp / "vo_p.wav"), "-i", music]; fl = [f"[0:a]volume={vg:.2f}dB,asplit=2[vo][key]",
          f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:{dur + 1:.2f},volume={mg:.2f}dB,"
          f"equalizer=f=3000:t=q:w=1:g=-3,volume='1+1.8*min(1,max(0,(t-{TAIL_AT:.2f})/0.35))':eval=frame{duck_expr()}[m0]",
          "[m0][key]sidechaincompress=threshold=0.05:ratio=2.5:attack=30:release=400:knee=4[mus]"]
    # 3. SFX: each cue gain-set from its own measured peak momentary loudness
    labs = []
    for k, c in enumerate(cues):
        cls = c.get("cls", "hit"); _, pk = measure(c["file"])
        g = (V_TARGET - c.get("under", SFX_PEAK_UNDER[cls])) - pk
        # short sounds (< 0.4 s) read low on the 400 ms meter and got boosted far too loud (a landing bonk hit -5 dBFS):
        # cap the gain so the cue's sample peak lands at least 8 dB under full scale before the bus
        spk = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", subprocess.run(["ffmpeg", "-hide_banner", "-i", c["file"], "-af", "ebur128=peak=sample",
                    "-f", "null", "-"], capture_output=True, text=True).stderr)[-1])
        g = min(g, -8.0 - spk)
        ms = int(max(0, c["t"] + c.get("shift", 0.07 if cls == "hit" else 0.0)) * 1000)   # mp3 decoder padding made hits land 2-3 f early
        chain = f"[{k + 2}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume={g:.2f}dB"
        if cls == "amb":  # keep ambience out of the speech band and short: HPF 150, LPF 7k, fade in/out
            chain += f",highpass=f=150,lowpass=f=7000,afade=t=in:d=0.6,atrim=0:{AMB_MAX_S + 1},afade=t=out:st={AMB_MAX_S}:d=1"
        if cls in ("foley", "hit"):
            chain += ",equalizer=f=3000:t=q:w=1:g=-3"   # leave the consonant band to the voice
        fl.append(chain + f",adelay={ms}:all=1[s{k}]"); ins += ["-i", c["file"]]; labs.append(f"[s{k}]")
    n = len(labs)
    fl.append("".join(labs) + f"amix=inputs={n}:normalize=0:duration=longest[sfx]" if n else "anullsrc=r=48000:cl=stereo,atrim=0:1[sfx]")
    # 4. bus: sum, true-peak limiter, final linear loudness trim to -14 LUFS, cut 0.15 s after the last sample of voice
    fl.append(f"[vo][mus][sfx]amix=inputs=3:normalize=0:duration=first,alimiter=limit=0.84:attack=5:release=50:level=false,"
              f"atrim=0:{dur + 0.15:.2f},afade=t=out:st={dur:.2f}:d=0.15[pre]")
    subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", ";".join(fl), "-map", "[pre]", str(tmp / "pre.wav")], check=True)
    pI, _ = measure(tmp / "pre.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp / "pre.wav"), "-af", f"volume={-14.0 - pI:.2f}dB,alimiter=limit=0.84:level=false",
                    "-ar", "48000", "-ac", "2", out], check=True)
    if stems:  # optional: write the three stems at final gain for checking
        d = pathlib.Path(stems); d.mkdir(parents=True, exist_ok=True); t = -14.0 - pI
        for lab, f in (("vo", "[vo]"), ("mus", "[mus]"), ("sfx", "[sfx]")):
            g2 = [x for x in fl[:-1]] + [f"{f}volume={t:.2f}dB,atrim=0:{dur + 0.15:.2f}[o]"]
            g2 += [f"[{x}]anullsink" for x in ("vo", "mus", "sfx") if f"[{x}]" != f]
            subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", ";".join(g2), "-map", "[o]", str(d / f"{lab}.wav")], check=True)
    print(f"voice gain {vg:+.1f} dB, music gain {mg:+.1f} dB, final trim {-14 - pI:+.1f} dB -> {out}")


if __name__ == "__main__":
    a = sys.argv[1:]; st = None
    if "--stems" in a: i = a.index("--stems"); st = a[i + 1]; a = a[:i] + a[i + 2:]
    import os; TAIL_AT = float(os.environ.get('TAIL_AT', '999')); main(*a, stems=st)
