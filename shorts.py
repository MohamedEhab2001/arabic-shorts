#!/usr/bin/env python3
"""Arabic animated-maps YouTube Shorts pipeline.

  python3 shorts.py build episodes/suez --variant egy msa      # full render with Gemini TTS
  python3 shorts.py build episodes/suez --placeholder          # silent voice, timing estimated (no API calls)
  python3 shorts.py stills episodes/suez --variant msa --at 2,9,15   # preview frames only
  python3 shorts.py voices                                     # list TTS-capable Gemini models

The Gemini key is read from GEMINI_API_KEY (or the misspelled GEMENEI_API_KEY) and is only ever
sent in the x-goog-api-key request header. It is never printed, logged, cached or written to disk.
"""
import argparse, base64, hashlib, json, os, re, subprocess, sys, time, urllib.error, urllib.request, wave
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


def scene_audio(ep, ep_dir, variant, placeholder, model, words_per_sec=2.5):
    v = ep["variants"][variant]
    clips = []
    for i, sc in enumerate(ep["scenes"]):
        text = sc["say"][variant]
        if placeholder:
            d = max(2.0, len(text.split()) / words_per_sec)
            clips.append(np.zeros(int(d * SR), np.float32))
            print(f"  [{variant}] scene {sc['id']}: placeholder {d:.1f}s")
        else:
            p = tts(text, v["voice"], v["style"], v.get("model", model), ROOT / "cache" / "tts")
            a, sr = read_wav(p)
            a = trim_silence(resample(a, sr), SR)
            clips.append(a)
            print(f"  [{variant}] scene {sc['id']}: {len(a) / SR:.2f}s")
    return clips


def build_variant(ep_dir, ep, variant, placeholder, model, fps, stills=None, sfx_on=True, motion_blur=1):
    out_dir = ROOT / "out" / ep["id"]; out_dir.mkdir(parents=True, exist_ok=True)
    work = out_dir / f"work_{variant}"; work.mkdir(exist_ok=True)
    clips = scene_audio(ep, ep_dir, variant, placeholder, model)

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
    """YouTube description: the episode's own text, then the data credits the maps need (Natural Earth always; the
    terrain sources whenever the video has a 3D globe scene). Paste it whole into the video's description."""
    parts = [ep.get("description") or ep.get("title", "")]
    credits = ["Map data: Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com."]
    if uses_globe(ep):
        credits.append((ROOT / "assets" / "terrain" / "CREDITS.txt").read_text().strip())
    parts.append("Credits:\n" + "\n".join(credits))
    return "\n\n".join(p for p in parts if p) + "\n"


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("build", "stills"):
        b = sub.add_parser(name)
        b.add_argument("episode")
        b.add_argument("--variant", nargs="+", default=None)
        b.add_argument("--placeholder", action="store_true", help="no TTS calls; silent voice with estimated timing")
        b.add_argument("--model", default=DEFAULT_MODEL)
        b.add_argument("--fps", type=int, default=30)
        b.add_argument("--no-sfx", action="store_true", help="voice only, no transition whooshes")
        b.add_argument("--motion-blur", type=int, default=1, help="light motion blur: N moments blended per frame (try 3; render takes N times longer)")
        if name == "stills":
            b.add_argument("--at", default="1,4,8,15,22,30,38,46,52")
    sub.add_parser("voices")
    a = ap.parse_args()
    if a.cmd == "voices":
        return list_tts_models()
    ep_dir, ep = load_episode(a.episode)
    for v in a.variant or list(ep["variants"]):
        build_variant(ep_dir, ep, v, a.placeholder, a.model, a.fps, stills=a.at if a.cmd == "stills" else None, sfx_on=not getattr(a, "no_sfx", False), motion_blur=a.motion_blur)


if __name__ == "__main__":
    main()
