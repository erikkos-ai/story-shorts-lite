#!/usr/bin/env python3
"""voice.py - free narration + word timings + timeline.ts for a Story Shorts film (edge-tts: no account, no API key).

    uv run --with edge-tts python tools/voice.py src/videos/lightning/script.json

script.json (lives in the film folder src/videos/<id>/):
  {"voice": "en-US-AndrewNeural", "rate": "+12%", "pitch": "+0Hz", "gap": 0.25, "duration": 67.1,
   "lines": [{"text": "[rod] He nailed an iron rod to the top of his barn,", "at": 0.0}, ...]}

- [name] before a word starts the beat (shot) called `name` on that word. The first line must start with one.
  stage.ts / takes.ts / look.ts use these names (shotAt(f).name, SHOT_REAL['name'], mk('name', ...)).
- "at" (optional, seconds) pins a line's first word to that time. The example film pins every beat, because its
  camera was timed to them. A line too long for its slot is re-spoken faster (up to +45 %).
- Without "at", lines follow each other with "gap" seconds between them (the normal way for a NEW story:
  voice first, then time the picture from the words).
- "duration" (optional) = film length (leave ~1 s after the last word for the end hold); default = last word + 1.0 s.

Writes:
  public/<id>/voice.wav        mono 48 kHz
  public/<id>/words.json       [{"w", "s", "e"}]  (seconds, the script's own spelling)
  src/videos/<id>/timeline.ts  WORDS, CAPS (1-3 word captions), SHOT_START, SHOT_REAL, END_REAL, VOICE_END ...
Needs internet (edge-tts uses Microsoft's free online voices) and ffmpeg.
Other voices: en-US-GuyNeural, en-US-ChristopherNeural, en-GB-RyanNeural, en-US-JennyNeural (edge-tts --list-voices).
"""
import asyncio, difflib, json, re, subprocess, sys, tempfile, wave
from pathlib import Path

SR = 48000
norm = lambda s: re.sub(r"[^a-z0-9']", '', s.lower().replace('’', "'"))


def run(*a):
    r = subprocess.run(a, capture_output=True)
    if r.returncode: sys.exit(r.stderr.decode()[-800:])


async def speak(text, voice, rate, pitch, mp3):
    import edge_tts
    for attempt in range(4):
        try:
            words = []
            c = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary='WordBoundary')
            with open(mp3, 'wb') as f:
                async for ch in c.stream():
                    if ch['type'] == 'audio': f.write(ch['data'])
                    elif ch['type'] == 'WordBoundary':
                        s = ch['offset'] / 1e7; words.append({'w': ch['text'], 's': s, 'e': s + ch['duration'] / 1e7})
            if words: return words
        except Exception as e:
            print('  edge-tts retry', attempt + 1, e, file=sys.stderr)
            await asyncio.sleep(2 + attempt * 3)
    sys.exit('edge-tts failed (no internet?)')


def pct(rate): return int(re.sub(r'[^\d]', '', rate) or 0) * (-1 if rate.strip().startswith('-') else 1)


def tokens(text):
    """script tokens (spoken words, with punctuation) + {token index: beat name} from [name] markers"""
    toks, marks = [], {}
    for t in text.split():
        m = re.fullmatch(r'\[(\w+)\]', t)
        if m: marks[len(toks)] = m.group(1)
        elif re.search(r'\w', t): toks.append(t)
    return toks, marks


def align(toks, ws):
    """give every script token a (start, end) from edge-tts word boundaries, keeping the script's spelling"""
    a, b = [norm(t) for t in toks], [norm(w['w']) for w in ws]
    out = [None] * len(toks)
    for blk in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_matching_blocks():
        for k in range(blk.size): out[blk.a + k] = (ws[blk.b + k]['s'], ws[blk.b + k]['e'])
    # unmatched tokens (numbers, hyphenated words split differently): share the gap between their neighbours
    i = 0
    while i < len(out):
        if out[i] is None:
            j = i
            while j < len(out) and out[j] is None: j += 1
            s0 = out[i - 1][1] if i > 0 else (ws[0]['s'] if ws else 0.0)
            s1 = out[j][0] if j < len(out) else (ws[-1]['e'] if ws else s0 + 0.3 * (j - i))
            step = max(0.05, (s1 - s0) / (j - i))
            for k in range(i, j): out[k] = (s0 + (k - i) * step, s0 + (k - i + 1) * step)
            i = j
        else: i += 1
    return out


def clip(text, cfg, rate, tmp, i):
    """speak one line (markers removed), trim it to its words -> (pcm bytes, [(token, s, e)] relative to the trim)"""
    toks, _ = tokens(text)
    mp3, wav = tmp / f'l{i}.mp3', tmp / f'l{i}.wav'
    ws = asyncio.run(speak(' '.join(toks), cfg.get('voice', 'en-US-AndrewNeural'), f'{rate:+d}%', cfg.get('pitch', '+0Hz'), mp3))
    a, b = max(0, ws[0]['s'] - 0.03), ws[-1]['e'] + 0.12
    run('ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', str(mp3),
        '-af', 'afade=t=in:d=0.01,afade=t=out:st=%.3f:d=0.03' % max(0, b - a - 0.03), '-ac', '1', '-ar', str(SR), '-c:a', 'pcm_s16le', str(wav))
    with wave.open(str(wav)) as w: pcm = w.readframes(w.getnframes())
    return pcm, [(t, s - a, e - a) for t, (s, e) in zip(toks, align(toks, ws))]


def captions(W):
    """1-3 word captions: break after punctuation or a pause > 0.25 s"""
    caps, i = [], 0
    while i < len(W):
        j = i
        while j + 1 < len(W) and j - i < 2 and not re.search(r'[,.?!;:"]$', W[j][0]) and W[j + 1][1] - W[j][2] <= 0.25: j += 1
        caps.append([i, j]); i = j + 1
    return caps


def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    sp = Path(sys.argv[1]).resolve(); cfg = json.load(open(sp)); lines = cfg['lines']
    vid = sp.parent.name; root = sp.parents[3]          # <root>/src/videos/<id>/script.json
    pub = root / 'public' / vid; pub.mkdir(parents=True, exist_ok=True)
    base, gap = pct(cfg.get('rate', '+0%')), cfg.get('gap', 0.25)
    tmp = Path(tempfile.mkdtemp())
    placed, t = [], 0.0
    for i, ln in enumerate(lines):
        start = ln.get('at', t)
        nxt = next((l['at'] for l in lines[i + 1:] if 'at' in l), cfg.get('duration'))
        room = (nxt - start - 0.08) if nxt is not None and 'at' in ln else None
        rate = base
        pcm, ws = clip(ln['text'], cfg, rate, tmp, i)
        for _ in range(3):  # too long for its slot -> say it faster (max +45 %)
            d = len(pcm) / 2 / SR
            if room is None or d <= room or rate >= base + 45: break
            rate = min(base + 45, rate + int((d / room - 1) * 100) + 4)
            pcm, ws = clip(ln['text'], cfg, rate, tmp, i)
        d = len(pcm) / 2 / SR
        if room is not None and d > room: print(f'  ! line {i + 1} is {d:.2f}s but its slot is {room:.2f}s: shorten it', file=sys.stderr)
        placed.append((start, pcm, ws, ln['text'], rate))
        t = start + d + gap
    last = max(s + len(p) / 2 / SR for s, p, *_ in placed)
    dur = cfg.get('duration') or round(last + 1.0, 2)
    buf = bytearray(int(dur * SR) * 2)
    W, marks = [], {}
    for s, pcm, ws, text, rate in placed:
        o = int(s * SR) * 2; pcm = pcm[:max(0, len(buf) - o)]; buf[o:o + len(pcm)] = pcm
        _, mk = tokens(text)
        for k, name in mk.items(): marks[len(W) + k] = name
        W += [[w, round(s + a, 3), round(s + e, 3)] for w, a, e in ws]
    if 0 not in marks: sys.exit('the first line must start with a [beat] marker, e.g. "[hook] He nailed ..."')
    with wave.open(str(pub / 'voice.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(bytes(buf))
    json.dump([{'w': w, 's': s, 'e': e} for w, s, e in W], open(pub / 'words.json', 'w'), indent=0)
    shot_real = {name: (0.0 if k == 0 else W[k][1]) for k, name in sorted(marks.items())}
    end_real = round(W[-1][2], 3)
    J = json.dumps
    src = f'''// GENERATED by tools/voice.py from src/videos/{vid}/script.json (identity timeline: staging clock = voice clock).
// Do not edit by hand: change script.json and run the voice tool again.
export const FPS = 30;
export const OLD_TOTAL = {round(dur * 30)};
export const WORDS: [string, number, number][] = {J(W)};
export const CAPS: [number, number][] = {J(captions(W))};
export const SHOT_START: Record<string, number> = {J({k: round(v * 30) for k, v in shot_real.items()})};
export const SHOT_REAL: Record<string, number> = {J(shot_real)};
export const WORDS_REAL: [string, number, number][] = WORDS;
export const END_REAL = {end_real};
export const VOICE_END = {dur};
export const WARP: [number, number][] = [[0, 0], [{end_real}, {end_real}]];
export const warp = (t: number) => t;
'''
    (sp.parent / 'timeline.ts').write_text(src)
    print(f'voice.wav + words.json -> public/{vid}/   timeline.ts -> src/videos/{vid}/   ({dur:.2f} s, {len(W)} words, '
          f'{len(W) / max(0.1, end_real):.2f} words/s)')
    for s, pcm, ws, text, rate in placed:
        print(f"  {s:6.2f}-{s + len(pcm) / 2 / SR:6.2f}  {'(' + f'{rate:+d}%' + ') ' if rate != base else ''}{text}")


main()
