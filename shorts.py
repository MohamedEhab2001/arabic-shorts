#!/usr/bin/env python3
"""Arabic animated-maps YouTube Shorts pipeline.

  python3 shorts.py make episodes/<id>                         # the one command: check, voice, render, publishing files
  python3 shorts.py check episodes/<id> [--fix]                # shot plan, assets, sources and title, before rendering
  python3 shorts.py publish episodes/<id>                      # thumbnail + .youtube.json again, after editing "youtube"
  python3 shorts.py build episodes/suez --variant egy msa      # render both variants with their default voices
  python3 shorts.py build episodes/suez --placeholder          # silent voice, timing estimated (no API calls)
  python3 shorts.py stills episodes/suez --variant msa --at 2,9,15   # preview frames only
  python3 shorts.py voices                                     # list TTS-capable Gemini models

The Gemini key is read from GEMINI_API_KEY (or the misspelled GEMENEI_API_KEY) and is only ever
sent in the x-goog-api-key request header. It is never printed, logged, cached or written to disk.
"""
import argparse, base64, hashlib, html, io, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.request, wave
from pathlib import Path

import numpy as np

from tools import storytelling, workspace, product, extensions, channels, character, start, onboarding, components, media, covers, elevenlabs, publisher, usage

ROOT = Path(__file__).resolve().parent
SR = 48000
API = "https://generativelanguage.googleapis.com/v1beta"
DEFAULT_MODEL = os.environ.get("GEMINI_TTS_MODEL", "gemini-2.5-flash-preview-tts")


# ---------------------------------------------------------------- key handling
def _key():
    for name in ("GEMINI_API_KEY", "GEMENEI_API_KEY"):
        v = os.environ.get(name, "").strip()
        if v:
            return v
    sys.exit("No Gemini key: set GEMINI_API_KEY in the environment (value is never printed).")


def _scrub(text):
    """Remove the key from any text before it can reach stdout/stderr."""
    for name in ("GEMINI_API_KEY", "GEMENEI_API_KEY"):
        v = os.environ.get(name, "").strip()
        if v:
            text = text.replace(v, "***")
    return text


def _request(method, url, body=None, timeout=180):
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", "x-goog-api-key": _key()})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            payload = json.loads(e.read())
        except Exception:
            payload = {}
        return e.code, payload


# ---------------------------------------------------------------- audio helpers
def read_wav(p):
    with wave.open(str(p)) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
        if w.getnchannels() > 1:
            a = a.reshape(-1, w.getnchannels()).mean(1)
        return a, w.getframerate()


def write_wav(p, a, sr=SR):
    a = np.clip(a, -1, 1)
    with wave.open(str(p), "wb") as w:
        w.setnchannels(1 if a.ndim == 1 else a.shape[1]); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((a * 32767).astype(np.int16).tobytes())


def resample(a, sr_in, sr_out=SR):
    if sr_in == sr_out:
        return a
    n = int(len(a) * sr_out / sr_in)
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)


def trim_silence(a, sr, thr=0.012, pad=0.06):
    idx = np.where(np.abs(a) > thr)[0]
    if not len(idx):
        return a
    s, e = max(0, idx[0] - int(pad * sr)), min(len(a), idx[-1] + int(pad * sr))
    return a[s:e]


def level_clips(clips):
    """Trim jumps between voices by up to 4 dB. Keep dynamics within a scene."""
    def speech_level(c):
        hop = SR // 50
        windows = c[:len(c) // hop * hop].reshape(-1, hop)
        if not len(windows):
            return 0
        rms = np.sqrt(np.mean(windows ** 2, axis=1))
        speech = rms[rms > max(.005, rms.max() * .1)]
        return float(np.median(speech)) if len(speech) else 0

    levels = [speech_level(c) for c in clips]
    target = np.median([level for level in levels if level]) if any(levels) else 0
    limit = 10 ** (4 / 20)
    return [c * float(np.clip(target / level, 1 / limit, limit)) if level else c
            for c, level in zip(clips, levels)]


def atempo(a, factor, tmp):
    if abs(factor - 1) < 0.005:
        return a
    i, o = tmp.with_suffix(".in.wav"), tmp.with_suffix(".out.wav")
    write_wav(i, a)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(i), "-filter:a", f"atempo={factor:.4f}", str(o)], check=True)
    b, _ = read_wav(o)
    return b


# ---------------------------------------------------------------- Gemini TTS
INTERACTION_TTS = {"gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"}


def speech_request(text, voice, style, model):
    if model in INTERACTION_TTS:
        # 3.8 reads the transcript verbatim. Directions belong only in metadata.
        item = {"type": "text", "text": text,
                "annotations": [{"type": "speech_metadata", "style": style}]}
        return f"{API}/interactions", {
            "model": model, "store": False,
            "input": [{"type": "user_input", "content": [item]}],
            "response_format": {"type": "audio"},
            "generation_config": {"speech_config": [{"voice": voice}]},
        }
    return f"{API}/models/{model}:generateContent", {
        "contents": [{"parts": [{"text": f"{style}\n\n{text}"}]}],
        "generationConfig": {"responseModalities": ["AUDIO"],
                             "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}},
    }


def interaction_audio(data):
    blocks = [block for step in data.get("steps", []) if step.get("type") == "model_output"
              for block in step.get("content", []) if block.get("type") == "audio"]
    if not blocks:
        raise ValueError("Gemini returned no narration")
    try:
        buf = io.BytesIO(base64.b64decode(blocks[-1]["data"], validate=True))
        with wave.open(buf) as wav:
            if wav.getsampwidth() != 2 or not wav.getnframes() or wav.getframerate() < 1:
                raise ValueError()
            raw = wav.readframes(wav.getnframes())
            if len(raw) != wav.getnframes() * wav.getnchannels() * 2:
                raise ValueError()
            samples = np.frombuffer(raw, dtype="<i2").reshape(-1, wav.getnchannels())
            return resample(samples.mean(axis=1, dtype=np.float32) / 32768, wav.getframerate())
    except (EOFError, wave.Error, KeyError, TypeError, ValueError) as exc:
        raise ValueError("Gemini returned an invalid narration WAV") from exc


def tts(text, voice, style, model, cache_dir):
    cache_dir.mkdir(parents=True, exist_ok=True)
    h = hashlib.sha1(f"{model}|{voice}|{style}|{text}".encode()).hexdigest()[:16]
    out = cache_dir / f"{h}.wav"
    if out.exists():
        usage.voice("gemini", text, True)
        return out
    url, body = speech_request(text, voice, style, model)
    for attempt in range(7):
        usage.voice("gemini", text, False)
        status, data = _request("POST", url, body)
        usage.gemini("tts", model, data)
        if status == 200:
            if model in INTERACTION_TTS:
                audio = interaction_audio(data)
                with tempfile.NamedTemporaryFile(dir=cache_dir, delete=False) as tmp:
                    pending = Path(tmp.name)
                try:
                    write_wav(pending, audio)
                    pending.replace(out)
                finally:
                    pending.unlink(missing_ok=True)
                return out
            try:
                part = next(p for p in data["candidates"][0]["content"]["parts"] if "inlineData" in p)
            except (KeyError, IndexError, StopIteration):
                print(_scrub(f"  TTS returned no audio (finish: {data.get('candidates', [{}])[0].get('finishReason')}); retrying"))
                time.sleep(3); continue
            mime = part["inlineData"].get("mimeType", "")
            rate = int(re.search(r"rate=(\d+)", mime).group(1)) if "rate=" in mime else 24000
            pcm = np.frombuffer(base64.b64decode(part["inlineData"]["data"]), dtype=np.int16).astype(np.float32) / 32768
            write_wav(out, resample(pcm, rate))
            return out
        msg = _scrub(str(data.get("error", {}).get("message", "")))[:300]
        if status in (429, 500, 502, 503, 504):
            delay = 20 * (attempt + 1)
            m = re.search(r'"retryDelay":\s*"(\d+)s"', json.dumps(data))
            if m:
                delay = int(m.group(1)) + 2
            print(f"  TTS {status}: {msg[:120]} — waiting {delay}s")
            time.sleep(delay); continue
        sys.exit(f"TTS failed ({status}): {msg}")
    sys.exit("TTS failed after retries")


def list_tts_models():
    status, data = _request("GET", f"{API}/models?pageSize=200")
    if status != 200:
        sys.exit(f"models list failed ({status}): {_scrub(str(data.get('error', {}).get('message', '')))}")
    for m in data.get("models", []):
        if "tts" in m["name"].lower():
            print(m["name"], "—", m.get("displayName", ""))


# ---------------------------------------------------------------- captions
def chunk_caption(text, max_words=5):
    words = text.split()
    chunks, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= max_words or re.search(r"[،,.!؟?…:]$", w) and len(cur) >= 2:
            chunks.append(" ".join(cur)); cur = []
    if cur:
        if chunks and len(cur) <= 1:
            chunks[-1] += " " + " ".join(cur)
        else:
            chunks.append(" ".join(cur))
    return chunks


PUNCT = re.compile(r"[،,.!؟?…:»]+$")


def spoken_weights(cap_words, say_words):
    """Letters actually spoken for each caption word: a number written as digits in the caption
    ("133") takes the length of its spoken words in the narration ("مية تلاتة وتلاتين")."""
    import difflib
    L = lambda w: len(PUNCT.sub("", w)) + 1.5
    a = [" ".join(_norm_ar(w)) for w in cap_words]; b = [" ".join(_norm_ar(w)) for w in say_words]
    wt = [L(w) for w in cap_words]
    for op, i0, i1, j0, j1 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "replace":
            tot = sum(L(w) for w in say_words[j0:j1])
            for i in range(i0, i1):
                wt[i] = tot / (i1 - i0)
        elif op == "insert" and i0 > 0:
            wt[i0 - 1] += sum(L(w) for w in say_words[j0:j1])
    return wt


def word_times(clip, words, weights=None):
    """Estimated (start, end) seconds of each word inside a narration clip, from the voice itself.
    Speech runs come from the clip's quiet stretches; phrase breaks (punctuation) are matched to the
    nearest pauses in order, and words share each phrase's speech time by letter count."""
    d = len(clip) / SR
    if not words:
        return []
    env = np.abs(clip); thr = max(0.004, 0.05 * np.percentile(env, 99))
    loud = np.where(env > thr)[0]
    s0, s1 = (loud[0] / SR, loud[-1] / SR) if len(loud) else (0.0, d)
    pauses = [(a, b) for a, b in find_pauses(clip, 0.12) if s0 < a and b < s1]
    wt = weights or [len(PUNCT.sub("", w)) + 1.5 for w in words]
    breaks = [i for i, w in enumerate(words[:-1]) if PUNCT.search(w)]  # phrase ends after word i

    def speech_between(a, b):  # speech segments in [a, b], pauses removed
        segs, cur = [], a
        for p0, p1 in pauses:
            if p1 <= a or p0 >= b:
                continue
            if p0 > cur:
                segs.append((cur, p0))
            cur = max(cur, p1)
        if cur < b:
            segs.append((cur, b))
        return segs or [(a, b)]

    # where each phrase break would fall if speech were spread evenly by letters, then snap to a pause in order
    tot_speech = sum(e - b for b, e in speech_between(s0, s1))
    def at_speech(x):  # speech-time -> clock time
        for b, e in speech_between(s0, s1):
            if x <= e - b:
                return b + x
            x -= e - b
        return s1
    cum = np.cumsum(wt) / sum(wt)
    bounds, used = [], -1
    for i in breaks:
        est = at_speech(cum[i] * tot_speech)
        cands = [(abs((p0 + p1) / 2 - est), k) for k, (p0, p1) in enumerate(pauses) if k > used and abs((p0 + p1) / 2 - est) < 0.6]
        if cands:
            k = min(cands)[1]; used = k; bounds.append((i, pauses[k][0], pauses[k][1]))
    # distribute words inside each phrase over its speech time
    out = [None] * len(words)
    starts = [(-1, None, s0)] + bounds
    ends = bounds + [(len(words) - 1, s1, None)]
    for (i0, _, a), (i1, b, _) in zip(starts, ends):
        idx = list(range(i0 + 1, i1 + 1))
        segs = speech_between(a, b); span = sum(e - c for c, e in segs)
        w = np.array([wt[j] for j in idx]); c = np.concatenate([[0], np.cumsum(w)]) / w.sum() * span
        def clock(x):
            for c0, e0 in segs:
                if x <= e0 - c0 + 1e-9:
                    return c0 + x
                x -= e0 - c0
            return segs[-1][1]
        for n, j in enumerate(idx):
            out[j] = (round(clock(c[n]), 3), round(clock(c[n + 1]), 3))
    # A proportional boundary can fall *inside* the first syllable after a
    # pause. Snap the nearest word boundary, without reordering neighbours.
    for left, right in pauses:
        candidates = [(min(abs(out[i][1] - left), abs(out[i][1] - right)), i)
                      for i in range(len(out) - 1)
                      if out[i][0] + .04 <= left and right + .04 <= out[i + 1][1]]
        if candidates:
            distance, i = min(candidates)
            if distance <= .14:
                out[i] = (out[i][0], left)
                out[i + 1] = (right, out[i + 1][1])
    return out


def caption_times(scene, variant, clip, words, say, original_size):
    """Optional measured [start,end] seconds per caption token, relative to the trimmed scene voice."""
    pairs = scene.get("word_times", {}).get(variant)
    if pairs is None:
        return word_times(clip, words, spoken_weights(words, say))
    previous = 0
    if not isinstance(pairs, list) or len(pairs) != len(words):
        raise ValueError(f"{scene['id']}: expected {len(words)} word_times for {variant}")
    for pair in pairs:
        if not (isinstance(pair, list) and len(pair) == 2
                and all(type(x) in (int, float) for x in pair)
                and previous <= pair[0] < pair[1] <= original_size / SR + .001):
            raise ValueError(f"{scene['id']}: invalid word_times for {variant}: {pair}")
        previous = pair[1]
    ratio = len(clip) / original_size
    return [(a * ratio, b * ratio) for a, b in pairs]


def caption_html(chunk, digits, times=None):
    """times: [(t0, t1)] per word, absolute seconds; words get data-a/data-b so the engine can light the word being spoken."""
    def fmt(w):
        w = html.escape(w)
        if digits == "eastern":
            w = w.translate(str.maketrans("0123456789%,", "٠١٢٣٤٥٦٧٨٩٪٬"))
        return f"<b>{w}</b>" if re.search(r"[0-9٠-٩%٪]", w) else w
    if times:
        return " ".join(f'<i data-a="{a:.3f}" data-b="{b:.3f}">{fmt(w)}</i>' for w, (a, b) in zip(chunk.split(), times))
    return " ".join(fmt(w) for w in chunk.split())


def srt_time(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


# ---------------------------------------------------------------- sound effects and music
def whoosh(rng, length=0.55):
    L = int(length * SR); tt = np.arange(L) / SR
    nz = rng.standard_normal(L).astype(np.float32)
    # moving one-pole lowpass for a sweep
    y = np.zeros(L, np.float32); acc = 0.0
    cut = 0.02 + 0.25 * np.sin(np.pi * tt / length)
    for i in range(L):
        acc += cut[i] * (nz[i] - acc); y[i] = acc
    env = np.sin(np.pi * tt / length) ** 2
    return 0.35 * y * env


def pop_sfx(length=0.09):
    """A short, soft 'pop' for a card or label appearing: a falling sine blip."""
    L = int(length * SR); tt = np.arange(L) / SR
    f = 900 * np.exp(-tt * 18) + 380
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (0.32 * np.sin(ph) * np.exp(-tt * 38)).astype(np.float32)


def tick_sfx(freq=2100, length=0.018):
    L = int(length * SR); tt = np.arange(L) / SR
    return (0.16 * np.sin(2 * np.pi * freq * tt) * np.exp(-tt * 260)).astype(np.float32)


def ding_sfx(length=0.6):
    L = int(length * SR); tt = np.arange(L) / SR
    return (0.12 * (np.sin(2 * np.pi * 1320 * tt) + 0.45 * np.sin(2 * np.pi * 2640 * tt)) * np.exp(-tt * 7)).astype(np.float32)


def element_sfx(scenes, n):
    """Pops when cards appear, ticks while a counter runs (same easing as the engine), a soft ding when it lands."""
    out = np.zeros(n, np.float32)
    def add(t, w, g=1.0):
        s0 = int(t * SR)
        if 0 <= s0 < n:
            m = min(len(w), n - s0); out[s0:s0 + m] += g * w[:m]
    for s in scenes:
        dur = s["end"] - s["start"]
        for event in s.get("sounds", []):
            effects = {"pop": pop_sfx, "tick": tick_sfx, "ding": ding_sfx}
            offset, gain = float(event["at"]), float(event.get("gain", 1))
            if not (0 <= offset < dur and 0 <= gain <= 2 and event["kind"] in effects):
                raise ValueError(f"Invalid sound in {s.get('id')}")
            add(s["start"] + offset, effects[event["kind"]](), gain)
        for el in s.get("elements", []):
            t0 = s["start"] + (el.get("in") or 0) * dur
            ty = el.get("type")
            if ty in ("tag", "stat", "title", "flags", "year", "follow", "label", "pin"):
                add(t0, pop_sfx(), 0.55 if ty in ("label", "pin") else 1.0)
            elif ty == "counter":
                span = max(0.3, (el.get("dur") or 0) * dur or 1.3)
                N = 18
                for k in range(1, N):  # expo.out: u = 1 - 2^(-10x)  ->  x = -log2(1-u)/10
                    x = -np.log2(1 - k / N) / 10
                    add(t0 + span * x, tick_sfx(1900 + 25 * k))
                add(t0 + span, ding_sfx())
    return out


def music_bed(n, seed=3):
    """A quiet procedural pad (minor chords, soft saw-like tones, slow swell) with a gentle pulse.
    Written in code: no samples, nothing to license."""
    rng = np.random.default_rng(seed)
    hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
    prog = [[57, 60, 64, 45], [53, 57, 60, 41], [48, 55, 64, 36], [55, 59, 62, 43]]  # Am F C G (with bass)
    seg = 4.0; L = int(seg * SR); xf = int(0.8 * SR)
    out = np.zeros(n + L, np.float32); tt = np.arange(L + xf) / SR
    env = np.minimum(1, np.minimum(tt / 0.8, (seg + 0.8 - tt) / 0.8)).astype(np.float32)
    k = 0
    for start in range(0, n, L):
        chord = prog[k % len(prog)]; k += 1
        y = np.zeros(len(tt), np.float32)
        for m in chord:
            for det in (-0.0018, 0.0018):
                f0 = hz(m) * (1 + det); ph = rng.uniform(0, 2 * np.pi)
                for h in range(1, 7):
                    y += (np.sin(2 * np.pi * f0 * h * tt + ph * h) / h ** 1.7).astype(np.float32)
        y *= env * (0.85 + 0.15 * np.sin(2 * np.pi * 0.25 * tt))
        e = min(len(out), start + len(y)); out[start:e] += y[: e - start]
    out = out[:n]
    beat = 60 / 84; pulse = np.zeros(n, np.float32); pl = int(0.25 * SR); pt = np.arange(pl) / SR
    thump = (np.sin(2 * np.pi * 55 * pt) * np.exp(-pt * 16)).astype(np.float32)
    for i in range(int(n / SR / beat)):
        s0 = int(i * beat * SR); m = min(pl, n - s0)
        if m > 0: pulse[s0:s0 + m] += thump[:m] * (1.0 if i % 2 == 0 else 0.55)
    y = out / max(1e-6, np.abs(out).max()) * 0.8 + 0.35 * pulse
    fade = np.minimum(1, np.minimum(np.arange(n) / (1.2 * SR), (n - np.arange(n)) / (2.5 * SR)))
    return (y * fade).astype(np.float32)


# ---------------------------------------------------------------- build
def load_episode(ep_dir, channel=None):
    ep_dir = Path(ep_dir)
    ep = channels.load(ep_dir, channel)
    storytelling.validate(ep)
    return ep_dir, ep


def saved_narration(ep, variant, path):
    """Apply manual caption timing only to the exact recording it describes."""
    timing = ep.get("narration", {}).get(variant)
    if not timing or hashlib.sha256(path.read_bytes()).hexdigest() != timing["sha256"]:
        return None
    starts = timing["scene_starts"]
    for sc, start in zip(ep["scenes"], starts):
        boundaries = timing["word_boundaries"][sc["id"]]
        sc.setdefault("word_times", {})[variant] = [
            [round(a - start, 3), round(min(a + .54, b) - start, 3)]
            for a, b in zip(boundaries, boundaries[1:])]
    return starts


def find_pauses(a, min_gap=0.14):
    """Quiet stretches inside a narration, as (start, end) seconds, longest first not implied."""
    hop = int(0.01 * SR)
    rms = np.sqrt(np.convolve(a ** 2, np.ones(hop) / hop, mode="same")[::hop])
    quiet = rms < max(0.006, 0.06 * np.percentile(rms, 95))
    runs, i = [], 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]:
                j += 1
            if (j - i) * 0.01 >= min_gap and i > 0 and j < len(quiet):
                runs.append((i * 0.01, j * 0.01))
            i = j
        else:
            i += 1
    return runs


def cut_at(a, cuts):
    bounds = [0.0] + list(cuts) + [len(a) / SR]
    return [a[int(b0 * SR):int(b1 * SR)] for b0, b1 in zip(bounds, bounds[1:])]


def split_on_pauses(a, words, runs=None):
    """Cut one narration (all scenes read in one TTS request) back into scenes at its pauses.
    words: word count of each scene. Picks the pauses nearest to where each scene should end by its share of the
    words, in order. Returns the cut times in seconds, or None when the pauses do not line up with the text.
    The guess can be a phrase off when the voice pauses as long inside a sentence as between scenes:
    align_narration() checks it by transcription and moves wrong cuts."""
    n = len(words)
    if n == 1:
        return []
    runs = find_pauses(a) if runs is None else runs
    total, cum = len(a) / SR, np.cumsum(words) / sum(words)
    cuts, used, last = [], set(), 0.0
    for k in range(n - 1):
        want = cum[k] * total
        # the nearest unused pause after the last cut, longer pauses preferred
        cand = [(abs((r0 + r1) / 2 - want) - 0.4 * (r1 - r0), idx) for idx, (r0, r1) in enumerate(runs) if idx not in used and (r0 + r1) / 2 > last + 0.3]
        if not cand:
            return None
        _, idx = min(cand)
        used.add(idx); last = (runs[idx][0] + runs[idx][1]) / 2; cuts.append(last)
    for c, w in zip(cut_at(a, cuts), words):  # each piece should run about as long as its share of the words
        if not 0.5 <= (len(c) / SR / total) / (w / sum(words)) <= 2.0:
            return None
    return cuts


CHECK_MODEL = os.environ.get("GEMINI_CHECK_MODEL", "gemini-3.5-flash-lite")


def _wav_b64(a, sr=16000):
    import io
    b = io.BytesIO()
    with wave.open(b, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(resample(a, SR, sr), -1, 1) * 32767).astype(np.int16).tobytes())
    return base64.b64encode(b.getvalue()).decode()


def transcribe_clips(clips, model=CHECK_MODEL):
    """Transcribe each clip with a Gemini text model (not the TTS quota), one small request per clip: given several
    clips in one request, the model merges neighbours. Returns a list of strings, or None if a request fails.
    Used to check that a one-request narration was cut at the right places."""
    out = []
    for c in clips:
        parts = [{"text": "Transcribe this short Arabic (Egyptian dialect) audio clip word for word, in Arabic script. Answer with the transcript only."},
                 {"inlineData": {"mimeType": "audio/wav", "data": _wav_b64(c)}}]
        body = {"contents": [{"parts": parts}], "generationConfig": {"temperature": 0}}
        for attempt in range(4):
            try:
                status, data = _request("POST", f"{API}/models/{model}:generateContent", body)
            except (OSError, ValueError):
                usage.gemini("transcribe", model, {})
                return None
            usage.gemini("transcribe", model, data)
            if status in (429, 500, 502, 503, 504):
                time.sleep(15 * (attempt + 1)); continue
            break
        if status != 200:
            print(f"  transcription check failed ({status}): {_scrub(str(data.get('error', {}).get('message', '')))[:160]}")
            return None
        try:
            text = "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"]).strip()
            out.append(text.strip("\"'«» \n"))
        except (KeyError, IndexError):
            return None
    return out


def _norm_ar(t):
    t = re.sub(r"[\u064B-\u0652\u0640]", "", t)  # harakat and tatweel
    t = t.translate(str.maketrans("أإآىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "ااايهوي01234567890123456789"))  # letters, Eastern digits
    t = re.sub(r"(?<=\d)[,٬](?=\d)", "", t)  # 7,000 -> 7000
    return re.sub(r"[^\w\s]", " ", t).split()


def starts_like(transcript, texts, n=3):
    """Does a clip start with this scene's first words? texts: the narration and its caption (the caption writes
    numbers as digits, as a transcript usually does). A cut is right exactly when the clip after it starts with its
    own scene's words; endings are not compared, because a transcript often mishears the last word (a foreign name)."""
    from difflib import SequenceMatcher
    a = _norm_ar(transcript)[:n]
    return bool(a) and any(SequenceMatcher(None, " ".join(a), " ".join(_norm_ar(t)[:n])).ratio() >= 0.6 for t in texts)


def align_narration(a, texts, captions, max_tries=4):
    """Cut a one-request narration into scenes and check every cut by transcription: the clip after a cut must start
    with its scene's first words. A cut that fails is heard again, then moved to the nearest pause where it passes.
    Returns (cuts, ok). Missing cuts trigger fresh narration. Missing ok means the
    transcription service was unavailable and estimated cuts must not be cached."""
    runs = find_pauses(a)
    cuts = split_on_pauses(a, [len(t.split()) for t in texts], runs)
    if cuts is None:
        return None, None
    refs = [[t, c] for t, c in zip(texts, captions)]
    tr = transcribe_clips(cut_at(a, cuts))
    if not tr or len(tr) != len(texts):
        print("  transcription unavailable; using estimated cuts for this run only (not cached)")
        return cuts, None
    if not starts_like(tr[0], refs[0]):
        print("  first clip does not start with the script; falling back to per-scene voice")
        return None, None
    ok = [True] + [starts_like(t, r) for t, r in zip(tr[1:], refs[1:])]
    end = len(a) / SR
    for b in range(len(cuts)):
        if ok[b + 1]:
            continue
        nxt = cuts[b + 1] if b + 1 < len(cuts) else end
        clip = lambda m: a[int(m * SR):int(nxt * SR)]
        again = transcribe_clips([clip(cuts[b])])  # a transcript can be off by itself: hear it once more
        if again and starts_like(again[0], refs[b + 1]):
            ok[b + 1] = True
            continue
        lo = (cuts[b - 1] if b else 0.0) + 0.3
        mids = sorted(((r0 + r1) / 2 for r0, r1 in runs if lo < (r0 + r1) / 2 < nxt - 0.3 and abs((r0 + r1) / 2 - cuts[b]) > 0.05), key=lambda m: abs(m - cuts[b]))
        for m in mids[:max_tries]:
            heard = transcribe_clips([clip(m)])
            if heard and starts_like(heard[0], refs[b + 1]):
                print(f"  moved the cut between scenes {b + 1} and {b + 2} from {cuts[b]:.2f}s to {m:.2f}s (checked by transcription)")
                cuts[b] = m; ok[b + 1] = True
                break
        else:
            print(f"  the cut before scene {b + 2} is still in doubt; it starts: {(again or tr[b + 1:b + 2] or [''])[0][:60]}")
    return cuts, ok


def scene_audio(ep, ep_dir, variant, placeholder, model, words_per_sec=2.5, batch=False):
    v = ep["variants"][variant]
    texts = [sc["say"][variant] for sc in ep["scenes"]]
    if placeholder:
        clips = [np.zeros(int(max(2.0, len(t.split()) / words_per_sec) * SR), np.float32) for t in texts]
        for sc, c in zip(ep["scenes"], clips):
            print(f"  [{variant}] scene {sc['id']}: placeholder {len(c) / SR:.1f}s")
        return clips
    m = v.get("model", model)
    clips = None
    if batch:  # the whole script in one request (the free tier allows few requests a day), cut at the pauses
        style = v["style"] + " The text has several paragraphs: pause for about one second between paragraphs."
        p = tts("\n\n".join(texts), v["voice"], style, m, ROOT / "cache" / "tts")
        a, sr = read_wav(p)
        a = trim_silence(resample(a, sr), SR)
        caps = [(sc.get("caption") or {}).get(variant, t) for sc, t in zip(ep["scenes"], texts)]
        # the checked cuts are cached next to the audio, so a re-render costs no API calls
        # v2 excludes older entries where a failed transcription was marked OK.
        key = hashlib.sha1(json.dumps(["v2", CHECK_MODEL, texts, caps], ensure_ascii=False).encode()).hexdigest()[:16]
        cut_file = Path(p).with_suffix(f".cuts-{key}.json")
        if cut_file.exists():
            saved = json.loads(cut_file.read_text()); cuts, ok = saved["cuts"], saved["ok"]
        else:
            cuts, ok = align_narration(a, texts, caps)
            if cuts is not None and ok is not None and all(ok):
                with tempfile.NamedTemporaryFile("w", dir=cut_file.parent, delete=False) as tmp:
                    json.dump({"cuts": cuts, "ok": ok}, tmp)
                Path(tmp.name).replace(cut_file)
        if cuts is None:
            print(f"  [{variant}] the pauses in the one-request narration did not line up with the scenes: voicing scene by scene")
        else:
            clips = [trim_silence(c, SR) for c in cut_at(a, cuts)]
            # a cut still in doubt: voice the two scenes around it on their own
            redo = {j for i in range(1, len(ok or [])) if not ok[i] for j in (i - 1, i)}
            for i in sorted(redo):
                print(f"  [{variant}] scene {ep['scenes'][i]['id']}: voicing it on its own")
                q = tts(texts[i], v["voice"], v["style"], m, ROOT / "cache" / "tts")
                b, sr2 = read_wav(q)
                clips[i] = trim_silence(resample(b, sr2), SR)
    if clips is None:
        clips = []
        for t in texts:
            p = tts(t, v["voice"], v["style"], m, ROOT / "cache" / "tts")
            a, sr = read_wav(p)
            clips.append(trim_silence(resample(a, sr), SR))
    for sc, c in zip(ep["scenes"], clips):
        print(f"  [{variant}] scene {sc['id']}: {len(c) / SR:.2f}s")
    return clips


def local_voice(ep, variant, model_path):
    """Render each scene separately with an optional local Piper voice."""
    try:
        from piper_tts import PiperVoice, SynthesisConfig
    except ImportError as exc:
        raise SystemExit("For --piper-model install piper-tts==1.9.1") from exc
    cache = ROOT / "cache" / "piper"
    cache.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256()
    for source in (model_path, Path(str(model_path) + ".json")):
        with source.open("rb") as data:
            for block in iter(lambda: data.read(1024 * 1024), b""):
                digest.update(block)
    speed = ep["variants"][variant].get("piper_length_scale", 1.0)
    config = SynthesisConfig(length_scale=speed, noise_scale=.43, noise_w_scale=.28)
    voice = None
    clips = []
    for scene in ep["scenes"]:
        text = scene["say"][variant]
        key = json.dumps(["v1", digest.hexdigest(), speed, text])
        path = cache / (hashlib.sha256(key.encode()).hexdigest() + ".wav")
        if not path.exists():
            if voice is None:
                voice = PiperVoice.load(model_path)
            with tempfile.TemporaryDirectory(dir=cache) as tmp:
                recording = Path(tmp) / "audio.wav"
                with wave.open(str(recording), "wb") as wav:
                    voice.synthesize_wav(text, wav, config)
                samples, _ = read_wav(recording)
                if not np.any(samples):
                    raise ValueError(f"Empty Piper recording for {scene['id']}")
                recording.replace(path)
        samples, rate = read_wav(path)
        clips.append(trim_silence(resample(samples, rate), SR))
    return clips


def render_paths(ep, variant, placeholder):
    key = ep.get("channel", channels.DEFAULT)
    base = ROOT / "out" if key == channels.DEFAULT else ROOT / "out" / "_channels" / channels.slug(key)
    folder = base / ep["id"]
    label = variant + ("_placeholder" if placeholder else "")
    return folder, folder / f"work_{label}", f"{ep['id']}_{label}"


def build_variant(ep_dir, ep, variant, placeholder, model, fps, stills=None, sfx_on=True, motion_blur=1, batch_tts=None, word_sync=True, music=True, workers=1, piper_model=None,
                  provider=None, narration=None, scene_starts=None, pilot=False):
    revision = None
    if stills is None or not placeholder:
        revision = onboarding.guard(ep, pilot)
        if pilot and (placeholder or stills is not None):
            raise ValueError("A pilot requires a narrated video")
        if onboarding.path(ep.get("channel", channels.DEFAULT)).exists():
            approved = channels.settings(ep)["voices"][variant]["provider"]
            if piper_model or provider and provider != approved:
                raise ValueError("Use the approved provider or import finished narration")
    out_dir, work, stem = render_paths(ep, variant, placeholder)
    if stills is not None:
        work = work.with_name("preview_" + work.name)
    work.mkdir(parents=True, exist_ok=True)
    batch = ep.get("tts") == "batch" if batch_tts is None else batch_tts
    from tools.episode_animation import source_for
    animation = source_for(ep_dir, ep)
    profile = channels.settings(ep)
    voice = profile.get("voices", {}).get(variant, {})
    provider = provider or voice.get("provider", "gemini")
    use_elevenlabs = not (placeholder or piper_model or narration) and provider == "elevenlabs"
    source = ("imported" if narration else "placeholder" if placeholder else
              "piper" if piper_model else provider)
    mode = "stills" if stills is not None else "video"
    suffix = ".stills" if stills is not None else ""
    output = out_dir / f"{stem}{suffix}.usage.json"
    started = time.perf_counter()
    from tools import cues
    with usage.collect(ep, variant, fps, mode, source) as report:
        report["episode_sha256"] = usage.fingerprint(ep, variant, fps, animation)
        if use_elevenlabs and not voice and profile["channel"] == channels.DEFAULT:
            # Preserve explicit --provider elevenlabs for legacy non-Egyptian variants.
            voice = profile["voices"]["egy"]
        if narration:
            clips = elevenlabs.split_track(narration, scene_starts, len(ep["scenes"]), SR)
        elif use_elevenlabs:
            texts = [s["say"][variant] for s in ep["scenes"]]
            clips = [trim_silence(c, SR) for c in elevenlabs.generate(texts, ROOT / "cache/elevenlabs", SR, voice)]
        elif piper_model:
            clips = local_voice(ep, variant, piper_model)
        else:
            clips = scene_audio(ep, ep_dir, variant, placeholder, model, batch=batch)
    if not placeholder and not narration:
        clips = level_clips(clips)
    original_sizes = [len(c) for c in clips]

    LEAD, GAP, TAIL = 0.15, 0.32, 1.4
    padding = LEAD + (GAP + .08) * (len(clips) - 1) + TAIL
    raw = sum(original_sizes) / SR + padding
    target = ep.get("target_seconds", 54)
    if use_elevenlabs:
        clips = [atempo(c, voice.get("speed", 1.0), work / f"tempo{i}") for i, c in enumerate(clips)]
    elif "playback_speed" in voice and not placeholder and not narration and not piper_model:
        clips = [atempo(c, voice["playback_speed"], work / f"tempo{i}") for i, c in enumerate(clips)]
    elif raw > target + 1.5 and not placeholder and not narration:
        factor = min(1.18, (raw - padding) / max(.01, target - padding))
        print(f"  speeding voice x{factor:.3f} to approach {target}s (was {raw:.1f}s)")
        clips = [atempo(c, factor, work / f"tempo{i}") for i, c in enumerate(clips)]

    scenes, voice_offsets, srt, cursor = [], [], [], 0.0
    for i, (sc, clip) in enumerate(zip(ep["scenes"], clips)):
        d = len(clip) / SR
        # A finished narration already includes pauses and its chosen tempo.
        v0 = cursor if narration else cursor + (LEAD if i == 0 else 0.08)
        end = v0 + d if narration else v0 + d + (TAIL if i == len(clips) - 1 else GAP)
        voice_offsets.append(v0)
        cap_text = (sc.get("caption") or {}).get(variant) or sc["say"][variant]
        chunks = chunk_caption(cap_text)
        caps = []
        if word_sync and not placeholder:  # captions follow the voice word by word
            words = cap_text.split(); say = sc["say"][variant].split()
            # Supplied timestamps describe the original audio, before atempo.
            times = caption_times(sc, variant, clip, words, say, original_sizes[i])
            wt = [(v0 + a, v0 + b) for a, b in times]; k = 0
            for ci, c in enumerate(chunks):
                n_w = len(c.split()); ts = wt[k:k + n_w]; k += n_w
                a = ts[0][0] if ci else v0
                b = wt[k][0] if k < len(wt) else v0 + d
                caps.append({"start": round(a, 3), "end": round(b, 3), "text": c, "html": caption_html(c, ep.get("digits", "western"), ts)})
                srt.append((a, b, c))
        else:
            weights = [len(c.replace(" ", "")) + 3 for c in chunks]
            tot = sum(weights); tt = v0
            for c, w in zip(chunks, weights):
                cd = d * w / tot
                caps.append({"start": round(tt, 3), "end": round(tt + cd, 3), "text": c, "html": caption_html(c, ep.get("digits", "western"))})
                srt.append((tt, tt + cd, c)); tt += cd
        s = {k: v for k, v in sc.items() if k not in ("say", "caption", "word_times")}
        if any("onWord" in layer for layer in sc.get("elements", [])):
            if word_sync and not placeholder:
                starts = [a - cursor for a, _ in wt]
            else:
                count = len(cap_text.split())
                starts = [v0 - cursor + d * j / count for j in range(count)]
            s["elements"] = cues.apply(sc, variant, starts, end - cursor)
        s.update({"start": round(cursor, 3), "end": round(end, 3), "captions": caps})
        scenes.append(s); cursor = end

    timeline = {"duration": round(cursor, 3), "digits": ep.get("digits", "western"), "paths": ep.get("paths", {}), "cast": ep.get("cast", {}), "scenes": scenes}
    timeline.update(style=profile["style"], brand=profile["brand"], theme=profile.get("theme", {}), fps=fps)
    if profile.get("extensions"):
        timeline["extensions"] = profile["extensions"]
    media.attach(timeline, profile)
    if animation:
        timeline["animation"] = animation
    for option in ("drift", "showCaptions"):
        if option in ep:
            timeline[option] = ep[option]
    adapter = channels.pipeline(ep)
    if adapter:
        adapter.prepare(ep, profile, timeline)
    pids = {e["id"] for sc in ep["scenes"] for e in sc.get("elements", []) if e.get("type") == "photo"}
    if pids:
        idx = json.loads((ROOT / "assets" / "photos" / "index.json").read_text())
        timeline["photos"] = {k: idx[k] for k in pids if k in idx}
    direction = storytelling.compile_plan(ep, timeline)
    if direction:
        report["storytelling"] = direction
    report["duration_seconds"] = timeline["duration"]
    tl_path = work / "timeline.json"; tl_path.write_text(json.dumps(timeline, ensure_ascii=False, indent=1))
    print(f"  [{variant}] duration {cursor:.2f}s")

    # --- voice track (also drives lip sync for characters marked lipsync; skipped for placeholder audio)
    n = int(cursor * SR) + SR
    voice = np.zeros(n, np.float32)
    for off, c in zip(voice_offsets, clips):
        s0 = round(off * SR)
        voice[s0:s0 + len(c)] += c
    lip = []
    if not placeholder:
        voice_path = work / "voice.wav"; write_wav(voice_path, voice / max(1.0, np.abs(voice).max() * 1.05))
        lip = ["--voice", str(voice_path)]

    if stills is not None:
        subprocess.run(["node", str(ROOT / "engine/capture.js"), str(tl_path), str(work / "x.mp4"), "--stills", stills, "--stills-dir", str(out_dir / f"stills_{variant}")] + lip, check=True)
        usage.finish(report, ep_dir, output, started)
        return

    # --- audio mix
    rng = np.random.default_rng(11)
    sfx = np.zeros(n, np.float32)
    if sfx_on:
        for s in scenes[1:]:
            w = whoosh(rng); s0 = max(0, int((s["start"] - 0.25) * SR)); sfx[s0:s0 + len(w)] += w[: n - s0]
        sfx = sfx * 0.5 + element_sfx(scenes, n) * 0.6
    mix = voice + (sfx if sfx_on else 0)
    mix_path = work / "mix.wav"; write_wav(mix_path, mix / max(1.0, np.abs(mix).max() * 1.05))
    music_path = None
    if music and ep.get("music", True) and not placeholder:
        music_path = work / "music.wav"; write_wav(music_path, music_bed(n) * 0.5)

    video = work / "video.mp4"
    subprocess.run(["node", str(ROOT / "engine/capture.js"), str(tl_path), str(video), "--fps", str(fps), "--motion-blur", str(motion_blur), "--workers", str(workers)] + lip, check=True)
    final = out_dir / f"{stem}.mp4"
    if music_path:  # music ducks under the voice (sidechain), then the whole mix is loudness-normalised
        fc = ("[2:a]volume=0.32[m0];"
              "[m0][3:a]sidechaincompress=threshold=0.015:ratio=12:attack=12:release=420:makeup=1[m];"
              "[1:a][m]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-i", str(mix_path), "-i", str(music_path), "-i", str(voice_path),
                        "-filter_complex", fc, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                        "-ac", "2", "-profile:a", "aac_low", "-disposition:a:0", "default", "-shortest", "-movflags", "+faststart", str(final)], check=True)
    else:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-i", str(mix_path),
                        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                        "-ac", "2", "-profile:a", "aac_low", "-disposition:a:0", "default", "-shortest", "-movflags", "+faststart", str(final)], check=True)
    with open(final.with_suffix(".srt"), "w") as f:
        for i, (a, b, c) in enumerate(srt, 1):
            f.write(f"{i}\n{srt_time(a)} --> {srt_time(b)}\n{c}\n\n")
    final.with_suffix(".description.txt").write_text(description(ep))
    usage.finish(report, ep_dir, output, started)
    if pilot:
        onboarding.record(ep, variant, final, revision)
    print(f"  wrote {final} (+ .srt, .description.txt)")


def description(ep):
    """Keep style credits and photo attribution with the episode copy."""
    adapter = channels.pipeline(ep)
    yt = ep.get("youtube") or {}
    parts = [yt.get("description") or ep.get("description") or ep.get("title", "")]
    labels = channels.settings(ep).get("series", {})
    series = ep.get("series") or {}
    if series.get("number"):
        parts[0] = f"{labels.get('number', '#')} {series['number']} · " + parts[0]
    if series.get("next"):
        parts.append(f"{labels.get('next', 'Next')}: {series['next']}")
    if ep.get("sources"):
        urls = list(dict.fromkeys(s["url"] for s in ep["sources"] if s.get("url")))
        parts.append("Sources:\n" + "\n".join(urls))
    credits = adapter.credits(ep) if adapter else []
    credits.extend(ep.get("credits", []))
    pids = [e["id"] for sc in ep.get("scenes", []) for e in sc.get("elements", []) if e.get("type") == "photo"]
    if pids:  # real photos: author, licence and source for each, as their licences require
        idx = json.loads((ROOT / "assets" / "photos" / "index.json").read_text())
        for pid in dict.fromkeys(pids):
            p = idx[pid]
            credits.append(f"Photo: \"{p['title']}\" by {p['author']}, {p['licence']} ({p['licence_url']}), via Wikimedia Commons: {p['source']}")
    if adapter:
        credits.extend(adapter.trailing_credits(ep))
    if credits:
        parts.append("Credits:\n" + "\n".join(credits))
    if yt.get("tags"):
        parts.append(" ".join("#" + t.replace(" ", "_") for t in yt["tags"]))
    return "\n\n".join(p for p in parts if p) + "\n"


def publish_files(ep_dir, ep, variant, placeholder=False):
    """Write what the upload needs next to the video: <id>_<variant>.youtube.json (title, description, tags) and a
    thumbnail PNG (a frame of the video, at youtube.thumbnail_at seconds). Nothing is uploaded."""
    out_dir, work, stem = render_paths(ep, variant, placeholder)
    yt = ep.get("youtube") or {}
    at = float(yt.get("thumbnail_at", 0.4))  # default: the opening frame with the headline
    thumb = out_dir / f"{stem}.thumbnail.png"
    if not all((out_dir / f"{stem}.{ext}").is_file() for ext in ("mp4", "srt")):
        raise SystemExit(f"Missing video or subtitles for {stem}. Run build or make first.")
    with tempfile.TemporaryDirectory(dir=out_dir) as thumb_dir:
        subprocess.run(["node", str(ROOT / "engine/capture.js"), str(work / "timeline.json"), str(work / "x.mp4"),
                        "--thumbnail", "--stills", str(at), "--stills-dir", thumb_dir, "--voice", str(work / "voice.wav")], check=True)
        next(Path(thumb_dir).glob("*.png")).replace(thumb)
    meta = {"title": yt.get("title", ep.get("title", "")), "description": description(ep), "tags": yt.get("tags", []),
            "thumbnail": thumb.name, "video": f"{stem}.mp4", "subtitles": f"{stem}.srt"}
    poster = covers.render(ep_dir, ep, out_dir, stem)
    if poster:
        meta["cover"] = poster.name
    (out_dir / f"{stem}.youtube.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print(f"  wrote {thumb.name} and {stem}.youtube.json (review before upload)")


def check_cmd(ep_dir, ep, fix, strict, originality=True):
    adapter = channels.pipeline(ep)
    if adapter:
        return adapter.check(ep_dir, ep, fix, strict, originality)
    from tools.episode_animation import source_for
    try:
        source_for(ep_dir, ep)
        ids = [s.get("id") for s in ep["scenes"]]
        if not ids or not all(ids) or len(set(ids)) != len(ids):
            raise ValueError("Expected unique scene IDs")
        if not ep["variants"] or any(not s.get("say", {}).get(v) for s in ep["scenes"] for v in ep["variants"]):
            raise ValueError("Expected narration text for every scene and variant")
    except ValueError as exc:
        print(exc, file=sys.stderr)
        return False
    return True


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("build", "stills", "make"):
        b = sub.add_parser(name)
        b.add_argument("episode")
        if name == "build":
            b.add_argument("--pilot", action="store_true", help="render one narrated pilot for approval")
        b.add_argument("--variant", nargs="+", default=["egy"] if name == "make" else None)
        voice = b.add_mutually_exclusive_group()
        voice.add_argument("--piper-model", type=Path, help="local Piper .onnx file, one recording per scene")
        voice.add_argument("--placeholder", action="store_true", help="no TTS calls; silent voice with estimated timing")
        voice.add_argument("--provider", choices=("gemini", "elevenlabs"))
        voice.add_argument("--narration", type=Path, help="finished audio at final speed")
        b.add_argument("--scene-starts", type=float, nargs="+", help="scene starts in finished audio, in seconds")
        b.add_argument("--model", help="explicit Gemini model")
        b.add_argument("--fps", type=int)
        b.add_argument("--workers", type=int, choices=range(1, 5), default=1, help="parallel render pages (default 1)")
        b.add_argument("--no-sfx", action="store_true", help="voice only, no whooshes, pops or counter ticks")
        b.add_argument("--no-music", action="store_true", help="no music bed under the voice")
        b.add_argument("--no-word-sync", action="store_true", help="captions by line only, without the word-by-word highlight")
        b.add_argument("--motion-blur", type=int, default=1, help="light motion blur: N moments blended per frame (try 3; render takes N times longer)")
        if name == "make":
            b.add_argument("--no-originality", "--legacy", dest="no_originality", action="store_true", help="skip the originality and style checks (re-render of an episode made before them)")
        mode = b.add_mutually_exclusive_group()
        mode.add_argument("--per-scene-tts", dest="batch_tts", action="store_false", help="override batch mode with one TTS request per scene")
        mode.add_argument("--batch-tts", action="store_true", help="voice the entire script and split at pauses")
        b.set_defaults(batch_tts=None)
        if name == "stills":
            b.add_argument("--at", default="1,4,8,15,22,30,38,46,52")
    c = sub.add_parser("check", help="check the shot plan, the assets, the sources and the title before rendering")
    c.add_argument("episode")
    c.add_argument("--fix", action="store_true", help="add missing flags from the flag-icons package")
    c.add_argument("--lenient", action="store_true", help="only report a missing shot choice, sources or title")
    c.add_argument("--no-originality", "--legacy", dest="no_originality", action="store_true", help="skip the originality and style checks (an episode made before them)")
    pb = sub.add_parser("publish", help="write the thumbnail and .youtube.json again (after changing youtube fields), no render")
    pb.add_argument("episode")
    pb.add_argument("--variant", nargs="+", default=["egy"])
    pb.add_argument("--placeholder", action="store_true")
    cover = sub.add_parser("cover", help="render the standalone vertical cover without video or TTS")
    cover.add_argument("episode")
    cover.add_argument("--variant", default="egy")
    stats = sub.add_parser("usage", help="refresh an existing video report from external authoring totals")
    stats.add_argument("episode")
    stats.add_argument("--variant", default="egy")
    stats.add_argument("--placeholder", action="store_true")
    from tools import studio
    studio.register(sub)
    publisher.register(sub)
    sub.add_parser("voices")
    for name, parser in sub.choices.items():
        if name not in ("voices", "studio"):
            parser.add_argument("--channel", help="profile directory under channels/")
    components.register(sub)
    channels.register(sub)
    media.register(sub)
    start.register(sub)
    character.register(sub)
    workspace.register(sub)
    product.register(sub)
    extensions.register(sub)
    onboarding.register(sub)
    sub.add_parser("maps", help="Inspect animated-maps presets").add_argument("action", choices=["capabilities"])
    storytelling.register(sub)
    a = ap.parse_args(None if len(sys.argv) > 1 else ["start", "--questions"])
    if a.cmd == "studio":
        return studio.run(ap, a)
    if a.cmd == "maps":
        from importlib import import_module
        print(json.dumps(import_module("styles.animated-maps.pipeline").capabilities(), ensure_ascii=False))
        return
    if a.cmd in (*storytelling.CATALOG, "suggest", "retention"):
        try:
            print(json.dumps(storytelling.query(a), ensure_ascii=False))
            return
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
            ap.error(str(exc))
    if a.cmd == "start" and not a.brief and not a.interview:
        a.questions = True
    if a.cmd in ("extension","backup","rollback","product"):
        try:
            if a.cmd == "product":
                result = product.export()
            elif a.cmd == "extension":
                result = extensions.run(a)
            else:
                result = workspace.run(a)
            print(json.dumps(result, ensure_ascii=False, indent=2))
        except (ValueError, OSError, subprocess.CalledProcessError) as exc:
            ap.error(str(exc))
        return
    if a.cmd == "onboard":
        try:
            print(json.dumps(onboarding.run(a), ensure_ascii=False, indent=2))
        except (ValueError, OSError) as exc:
            ap.error(str(exc))
        return
    if a.cmd in ("character", "start", "plan", "capabilities"):
        try:
            result = character.run(a) if a.cmd == "character" else start.run(a)
            if not (a.cmd == "start" and not a.brief and not a.questions and sys.stdin.isatty()):
                print(json.dumps(result, ensure_ascii=False, indent=2))
        except (ValueError, OSError, EOFError) as exc:
            ap.error(str(exc))
        return
    if a.cmd in ("channel", "components", "media"):
        try:
            if a.cmd == "media":
                return print(json.dumps(media.run(a), ensure_ascii=False, indent=2))
            if a.cmd == "channel" and a.action == "preview":
                key = channels.slug(a.slug)
                path = a.episode or ROOT / "channels" / key / "episodes" / "intro"
                if not (path / "episode.json").is_file():
                    raise ValueError("No starter here. Pass --episode <episode folder>.")
                folder, ep = load_episode(path, key)
                if a.variant not in ep["variants"]:
                    raise ValueError("Unknown variant")
                return build_variant(folder, ep, a.variant, True, DEFAULT_MODEL,
                                     channels.settings(ep).get("fps", 30), stills=a.at)
            return channels.run(a) if a.cmd == "channel" else components.run(a)
        except (ValueError, OSError) as exc:
            print(json.dumps({"error": str(exc)}, ensure_ascii=False), file=sys.stderr)
            raise SystemExit(2) from None
    if (getattr(a, "fps", None) is not None and a.fps < 1) or getattr(a, "motion_blur", 1) < 1:
        ap.error("--fps and --motion-blur must be positive")
    if a.cmd == "voices":
        return list_tts_models()
    try:
        ep_dir, ep = load_episode(a.episode, a.channel)
        if a.cmd in ("make", "build", "publish", "distribute") or (a.cmd == "stills" and not a.placeholder):
            pilot = getattr(a, "pilot", False)
            onboarding.guard(ep, pilot)
            if pilot and (a.placeholder or len(a.variant or ep["variants"]) != 1):
                raise ValueError("Choose one narrated variant for the pilot")
    except (ValueError, OSError) as exc:
        ap.error(str(exc))
    if a.cmd in ("usage", "savings"):
        if a.variant not in ep["variants"]:
            ap.error("Unknown variant")
        folder, _, stem = render_paths(ep, a.variant, a.placeholder)
        try:
            return usage.refresh(folder / f"{stem}.usage.json", ep_dir, ep, a.variant, compact=a.cmd == "savings")
        except (ValueError, OSError, KeyError) as exc:
            ap.error(str(exc))
    if a.cmd == "cover":
        if a.variant not in ep["variants"] or "cover" not in ep:
            ap.error("Select an existing variant and configure cover.lines")
        folder, _, stem = render_paths(ep, a.variant, False)
        try:
            print(covers.render(ep_dir, ep, folder, stem))
        except ValueError as exc:
            ap.error(str(exc))
        return
    if a.cmd == "distribute":
        try:
            return publisher.run(a, ep, render_paths(ep, a.variant, False), description(ep), ROOT)
        except (ValueError, OSError, subprocess.CalledProcessError) as exc:
            ap.error(str(exc))
    if a.cmd == "publish":
        for v in a.variant:
            publish_files(ep_dir, ep, v, a.placeholder)
        return
    if a.cmd == "check":
        sys.exit(0 if check_cmd(ep_dir, ep, a.fix, not a.lenient, not a.no_originality) else 1)
    if a.narration and len(a.variant or ep["variants"]) != 1:
        ap.error("choose one --variant for a finished narration")
    if a.narration and not a.scene_starts:
        variant = next(iter(a.variant or ep["variants"]))
        a.scene_starts = saved_narration(ep, variant, a.narration)
    if bool(a.narration) != bool(a.scene_starts):
        ap.error("supply --narration and --scene-starts together unless the episode has matching timing")
    if a.model or a.batch_tts is not None:
        if a.provider == "elevenlabs" or a.narration or a.piper_model:
            ap.error("--model, --batch-tts and --per-scene-tts select Gemini")
        a.provider = "gemini"
    if onboarding.path(ep.get("channel", channels.DEFAULT)).exists() and (a.piper_model or a.provider and
            a.provider != channels.settings(ep)["voices"]["egy"]["provider"]):
        ap.error("Choose the approved provider or import finished narration")
    if a.cmd == "make" and a.batch_tts is None:
        a.batch_tts = True
    if a.cmd == "make":  # the one command: check (and add missing flags), voice, render, subtitles, publishing files
        if not check_cmd(ep_dir, ep, True, True, not a.no_originality):
            sys.exit("make stopped: fix the problems above (missing characters, sets, poses or props are drawn in the library, then committed)")
    for v in a.variant or list(ep["variants"]):
        if v not in ep["variants"]:
            ap.error(f"unknown variant {v!r} for {ep['id']}")
        fps = a.fps or channels.settings(ep).get("fps", 30)
        build_variant(ep_dir, ep, v, a.placeholder, a.model or DEFAULT_MODEL, fps,
                      stills=a.at if a.cmd == "stills" else None,
                      sfx_on=not a.no_sfx, motion_blur=a.motion_blur, batch_tts=a.batch_tts,
                      word_sync=not a.no_word_sync, music=not a.no_music, workers=a.workers, piper_model=a.piper_model,
                      provider=a.provider, narration=a.narration, scene_starts=a.scene_starts, pilot=getattr(a, "pilot", False))
        if a.cmd == "make":
            publish_files(ep_dir, ep, v, a.placeholder)


if __name__ == "__main__":
    main()
