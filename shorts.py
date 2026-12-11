#!/usr/bin/env python3
"""Arabic animated-maps YouTube Shorts pipeline.

  python3 shorts.py make episodes/<id>                         # the one command: check, voice, render, publishing files
  python3 shorts.py check episodes/<id> [--fix]                # shot plan, assets, sources and title, before rendering
  python3 shorts.py build episodes/suez --variant egy msa      # full render with Gemini TTS
  python3 shorts.py build episodes/suez --placeholder          # silent voice, timing estimated (no API calls)
  python3 shorts.py stills episodes/suez --variant msa --at 2,9,15   # preview frames only
  python3 shorts.py voices                                     # list TTS-capable Gemini models

The Gemini key is read from GEMINI_API_KEY (or the misspelled GEMENEI_API_KEY) and is only ever
sent in the x-goog-api-key request header. It is never printed, logged, cached or written to disk.
"""
import argparse, base64, hashlib, json, os, re, shutil, subprocess, sys, time, urllib.error, urllib.request, wave
from pathlib import Path

import numpy as np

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


def atempo(a, factor, tmp):
    if abs(factor - 1) < 0.005:
        return a
    i, o = tmp.with_suffix(".in.wav"), tmp.with_suffix(".out.wav")
    write_wav(i, a)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(i), "-filter:a", f"atempo={factor:.4f}", str(o)], check=True)
    b, _ = read_wav(o)
    return b


# ---------------------------------------------------------------- Gemini TTS
def tts(text, voice, style, model, cache_dir):
    cache_dir.mkdir(parents=True, exist_ok=True)
    h = hashlib.sha1(f"{model}|{voice}|{style}|{text}".encode()).hexdigest()[:16]
    out = cache_dir / f"{h}.wav"
    if out.exists():
        return out
    body = {
        "contents": [{"parts": [{"text": f"{style}\n\n{text}"}]}],
        "generationConfig": {"responseModalities": ["AUDIO"],
                             "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}},
    }
    for attempt in range(7):
        status, data = _request("POST", f"{API}/models/{model}:generateContent", body)
        if status == 200:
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


def caption_html(chunk, digits):
    def fmt(w):
        if digits == "eastern":
            w = w.translate(str.maketrans("0123456789%,", "٠١٢٣٤٥٦٧٨٩٪٬"))
        return f"<b>{w}</b>" if re.search(r"[0-9٠-٩%٪]", w) else w
    return " ".join(fmt(w) for w in chunk.split())


def srt_time(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


# ---------------------------------------------------------------- sfx (no music by design)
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


# ---------------------------------------------------------------- build
def load_episode(ep_dir):
    ep_dir = Path(ep_dir)
    ep = json.loads((ep_dir / "episode.json").read_text())
    return ep_dir, ep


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
            status, data = _request("POST", f"{API}/models/{model}:generateContent", body)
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
    t = t.translate(str.maketrans("أإآىةؤئ", "اااهيوي"))
    return re.sub(r"[^\w\s]", " ", t).split()


def clip_matches(transcript, texts, edge=2):
    """Does a clip hold this scene's words and nothing of its neighbours? Compares the first and last words
    (after normalising spelling), allowing small differences in how the dialect is written."""
    from difflib import SequenceMatcher
    a = _norm_ar(transcript)
    sim = lambda x, y: SequenceMatcher(None, " ".join(x), " ".join(y)).ratio()
    # texts: the narration and its caption (the caption writes numbers as digits, as a transcript usually does)
    ok = lambda side: any(b and sim(side(a), side(b)) >= 0.6 for b in map(_norm_ar, texts))
    return bool(a) and ok(lambda w: w[:edge]) and ok(lambda w: w[-edge:])


def align_narration(a, texts, captions, max_tries=4):
    """Cut a one-request narration into scenes and check every cut by transcription.
    A cut whose two clips do not start and end with their scenes' words is heard again, then moved to the nearest
    pause where both clips pass. Returns (cuts, ok): ok[i] is False for a scene still in doubt."""
    runs = find_pauses(a)
    cuts = split_on_pauses(a, [len(t.split()) for t in texts], runs)
    if cuts is None:
        return None, None
    refs = [[t, c] for t, c in zip(texts, captions)]
    tr = transcribe_clips(cut_at(a, cuts))
    if tr is None:
        print("  could not check the cuts by transcription: keeping the cuts guessed from the pauses")
        return cuts, [True] * len(texts)
    ok = [clip_matches(t, r) for t, r in zip(tr, refs)]
    seg = lambda x0, x1: a[int(x0 * SR):int(x1 * SR)]
    for b in range(len(cuts)):
        if ok[b] and ok[b + 1]:
            continue
        start = cuts[b - 1] if b else 0.0
        end = cuts[b + 1] if b + 1 < len(cuts) else len(a) / SR
        passes = lambda pair: pair is not None and clip_matches(pair[0], refs[b]) and clip_matches(pair[1], refs[b + 1])
        # a transcript can be off by itself: hear the current cut once more before moving it
        again = transcribe_clips([seg(start, cuts[b]), seg(cuts[b], end)])
        if passes(again):
            tr[b], tr[b + 1] = again; ok[b] = ok[b + 1] = True
            continue
        # move the cut only to a nearby pause where both clips verifiably start and end with their scenes' words
        mids = sorted(((r0 + r1) / 2 for r0, r1 in runs if start + 0.3 < (r0 + r1) / 2 < end - 0.3 and abs((r0 + r1) / 2 - cuts[b]) > 0.05), key=lambda m: abs(m - cuts[b]))
        for m in mids[:max_tries]:
            pair = transcribe_clips([seg(start, m), seg(m, end)])
            if passes(pair):
                print(f"  moved the cut between scenes {b + 1} and {b + 2} from {cuts[b]:.2f}s to {m:.2f}s (checked by transcription)")
                cuts[b] = m; tr[b], tr[b + 1] = pair; ok[b] = ok[b + 1] = True
                break
        else:
            if again is not None:
                tr[b], tr[b + 1] = again
                ok[b], ok[b + 1] = clip_matches(again[0], refs[b]), clip_matches(again[1], refs[b + 1])
    for i, (good, t) in enumerate(zip(ok, tr)):
        if not good:
            print(f"  scene {i + 1} still in doubt; heard: {t}")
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
        key = hashlib.sha1(json.dumps([texts, caps], ensure_ascii=False).encode()).hexdigest()[:16]
        cut_file = Path(p).with_suffix(f".cuts-{key}.json")
        if cut_file.exists():
            saved = json.loads(cut_file.read_text()); cuts, ok = saved["cuts"], saved["ok"]
        else:
            cuts, ok = align_narration(a, texts, caps)
            if cuts is not None:
                cut_file.write_text(json.dumps({"cuts": cuts, "ok": ok}))
        if cuts is None:
            print(f"  [{variant}] the pauses in the one-request narration did not line up with the scenes: voicing scene by scene")
        else:
            clips = [trim_silence(c, SR) for c in cut_at(a, cuts)]
            # two neighbours both in doubt mean their shared cut is still wrong: voice just those scenes on their own
            redo = {i for i in range(len(ok) - 1) if not ok[i] and not ok[i + 1]} | {i + 1 for i in range(len(ok) - 1) if not ok[i] and not ok[i + 1]}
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


def build_variant(ep_dir, ep, variant, placeholder, model, fps, stills=None, sfx_on=True, motion_blur=1, batch_tts=False):
    out_dir = ROOT / "out" / ep["id"]; out_dir.mkdir(parents=True, exist_ok=True)
    work = out_dir / f"work_{variant}"; work.mkdir(exist_ok=True)
    clips = scene_audio(ep, ep_dir, variant, placeholder, model, batch=batch_tts or ep.get("tts") == "batch")

    LEAD, GAP, TAIL = 0.15, 0.32, 1.4
    raw = LEAD + sum(len(c) / SR for c in clips) + GAP * (len(clips) - 1) + TAIL
    target = ep.get("target_seconds", 54)
    if raw > target + 1.5 and not placeholder:
        factor = min(1.18, (raw - LEAD - TAIL - GAP * (len(clips) - 1)) / (target - LEAD - TAIL - GAP * (len(clips) - 1)))
        print(f"  speeding voice x{factor:.3f} to approach {target}s (was {raw:.1f}s)")
        clips = [atempo(c, factor, work / f"tempo{i}") for i, c in enumerate(clips)]

    scenes, voice_offsets, srt, cursor = [], [], [], 0.0
    for i, (sc, clip) in enumerate(zip(ep["scenes"], clips)):
        d = len(clip) / SR
        v0 = cursor + (LEAD if i == 0 else 0.08)
        end = v0 + d + (TAIL if i == len(clips) - 1 else GAP)
        voice_offsets.append(v0)
        cap_text = sc.get("caption", sc["say"])[variant]
        chunks = chunk_caption(cap_text)
        weights = [len(c.replace(" ", "")) + 3 for c in chunks]
        tot = sum(weights); tt = v0; caps = []
        for c, w in zip(chunks, weights):
            cd = d * w / tot
            caps.append({"start": round(tt, 3), "end": round(tt + cd, 3), "text": c, "html": caption_html(c, ep.get("digits", "western"))})
            srt.append((tt, tt + cd, c)); tt += cd
        s = {k: v for k, v in sc.items() if k not in ("say", "caption")}
        s.update({"start": round(cursor, 3), "end": round(end, 3), "captions": caps})
        scenes.append(s); cursor = end

    timeline = {"duration": round(cursor, 3), "digits": ep.get("digits", "western"), "paths": ep.get("paths", {}), "cast": ep.get("cast", {}), "scenes": scenes}
    if uses_globe(ep):  # 3D globe scenes: build any relief texture the episode lists that is not there yet
        sys.path.insert(0, str(ROOT / "tools")); import terrain
        timeline["terrain"] = terrain.ensure(ep)
    tl_path = work / "timeline.json"; tl_path.write_text(json.dumps(timeline, ensure_ascii=False, indent=1))
    print(f"  [{variant}] duration {cursor:.2f}s")

    # --- voice track (also drives lip sync for characters marked lipsync; skipped for placeholder audio)
    n = int(cursor * SR) + SR
    voice = np.zeros(n, np.float32)
    for off, c in zip(voice_offsets, clips):
        s0 = int(off * SR); voice[s0:s0 + len(c)] += c
    lip = []
    if not placeholder:
        voice_path = work / "voice.wav"; write_wav(voice_path, voice / max(1.0, np.abs(voice).max() * 1.05))
        lip = ["--voice", str(voice_path)]

    if stills is not None:
        subprocess.run(["node", str(ROOT / "engine/capture.js"), str(tl_path), str(work / "x.mp4"), "--stills", stills, "--stills-dir", str(out_dir / f"stills_{variant}")] + lip, check=True)
        return

    # --- audio mix
    rng = np.random.default_rng(11)
    sfx = np.zeros(n, np.float32)
    for s in scenes[1:]:
        w = whoosh(rng); s0 = max(0, int((s["start"] - 0.25) * SR)); sfx[s0:s0 + len(w)] += w[: n - s0]
    mix = voice + (sfx * 0.5 if sfx_on else 0)
    mix_path = work / "mix.wav"; write_wav(mix_path, mix / max(1.0, np.abs(mix).max() * 1.05))

    video = work / "video.mp4"
    subprocess.run(["node", str(ROOT / "engine/capture.js"), str(tl_path), str(video), "--fps", str(fps), "--motion-blur", str(motion_blur)] + lip, check=True)
    final = out_dir / f"{ep['id']}_{variant}{'_placeholder' if placeholder else ''}.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-i", str(mix_path),
                    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                    "-shortest", "-movflags", "+faststart", str(final)], check=True)
    with open(final.with_suffix(".srt"), "w") as f:
        for i, (a, b, c) in enumerate(srt, 1):
            f.write(f"{i}\n{srt_time(a)} --> {srt_time(b)}\n{c}\n\n")
    final.with_suffix(".description.txt").write_text(description(ep))
    print(f"  wrote {final} (+ .srt, .description.txt)")


def uses_globe(ep):
    return any(sc.get("view") == "globe" for sc in ep["scenes"])


def description(ep):
    """YouTube description: the episode's own text, its sources, then the data credits the maps need (Natural Earth
    always; the terrain sources whenever the video has a 3D globe scene). Paste it whole into the video's description."""
    yt = ep.get("youtube") or {}
    parts = [yt.get("description") or ep.get("description") or ep.get("title", "")]
    if ep.get("sources"):
        urls = list(dict.fromkeys(s["url"] for s in ep["sources"] if s.get("url")))
        parts.append("Sources:\n" + "\n".join(urls))
    credits = ["Map data: Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com."]
    if uses_globe(ep):
        credits.append((ROOT / "assets" / "terrain" / "CREDITS.txt").read_text().strip())
    parts.append("Credits:\n" + "\n".join(credits))
    if yt.get("tags"):
        parts.append(" ".join("#" + t.replace(" ", "_") for t in yt["tags"]))
    return "\n\n".join(p for p in parts if p) + "\n"


def publish_files(ep_dir, ep, variant):
    """Write what the upload needs next to the video: <id>_<variant>.youtube.json (title, description, tags) and a
    thumbnail PNG (a frame of the video, at youtube.thumbnail_at seconds). Nothing is uploaded."""
    out_dir = ROOT / "out" / ep["id"]; work = out_dir / f"work_{variant}"
    yt = ep.get("youtube") or {}
    at = float(yt.get("thumbnail_at", 1.0))
    thumb_dir = out_dir / f"thumb_{variant}"
    subprocess.run(["node", str(ROOT / "engine/capture.js"), str(work / "timeline.json"), str(work / "x.mp4"),
                    "--stills", f"{at}", "--stills-dir", str(thumb_dir)], check=True, capture_output=True)
    thumb = out_dir / f"{ep['id']}_{variant}.thumbnail.png"
    shutil.move(str(next(thumb_dir.glob("*.png"))), thumb); shutil.rmtree(thumb_dir, ignore_errors=True)
    meta = {"title": yt.get("title", ep.get("title", "")), "description": description(ep), "tags": yt.get("tags", []),
            "thumbnail": thumb.name, "video": f"{ep['id']}_{variant}.mp4", "subtitles": f"{ep['id']}_{variant}.srt"}
    (out_dir / f"{ep['id']}_{variant}.youtube.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print(f"  wrote {thumb.name} and {ep['id']}_{variant}.youtube.json (not uploaded: review, then upload by hand)")


def check_cmd(ep_dir, ep, fix, strict):
    sys.path.insert(0, str(ROOT / "tools")); import episode_check
    return episode_check.report(ep_dir, ep, fix=fix, strict=strict)


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("build", "stills", "make"):
        b = sub.add_parser(name)
        b.add_argument("episode")
        b.add_argument("--variant", nargs="+", default=["egy"] if name == "make" else None)
        b.add_argument("--placeholder", action="store_true", help="no TTS calls; silent voice with estimated timing")
        b.add_argument("--model", default=DEFAULT_MODEL)
        b.add_argument("--fps", type=int, default=30)
        b.add_argument("--no-sfx", action="store_true", help="voice only, no transition whooshes")
        b.add_argument("--motion-blur", type=int, default=1, help="light motion blur: N moments blended per frame (try 3; render takes N times longer)")
        if name == "make":
            b.add_argument("--per-scene-tts", action="store_true", help="one TTS request per scene instead of one per voice")
        else:
            b.add_argument("--batch-tts", action="store_true", help="one TTS request per voice (the whole script), cut at the pauses")
        if name == "stills":
            b.add_argument("--at", default="1,4,8,15,22,30,38,46,52")
    c = sub.add_parser("check", help="check the shot plan, the assets, the sources and the title before rendering")
    c.add_argument("episode")
    c.add_argument("--fix", action="store_true", help="add missing flags from the flag-icons package")
    c.add_argument("--lenient", action="store_true", help="only report a missing shot choice, sources or title")
    sub.add_parser("voices")
    a = ap.parse_args()
    if a.cmd == "voices":
        return list_tts_models()
    ep_dir, ep = load_episode(a.episode)
    if a.cmd == "check":
        sys.exit(0 if check_cmd(ep_dir, ep, a.fix, not a.lenient) else 1)
    if a.cmd == "make":  # the one command: check (and add missing flags), voice, render, subtitles, publishing files
        if not check_cmd(ep_dir, ep, True, True):
            sys.exit("make stopped: fix the problems above (missing characters, sets, poses or props are drawn in the library, then committed)")
        for v in a.variant:
            build_variant(ep_dir, ep, v, a.placeholder, a.model, a.fps, sfx_on=not a.no_sfx, motion_blur=a.motion_blur, batch_tts=not a.per_scene_tts)
            publish_files(ep_dir, ep, v)
        return
    for v in a.variant or list(ep["variants"]):
        build_variant(ep_dir, ep, v, a.placeholder, a.model, a.fps, stills=a.at if a.cmd == "stills" else None, sfx_on=not a.no_sfx, motion_blur=a.motion_blur, batch_tts=a.batch_tts)


if __name__ == "__main__":
    main()
