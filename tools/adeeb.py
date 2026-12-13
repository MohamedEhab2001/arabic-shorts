"""ElevenLabs voice selection, original-speed cache, and finished narration import."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import urllib.error
import urllib.request

import numpy as np


SPEED = 1.20
VOICE = "Adeeb - Neutral and Natural"
API = "https://api.elevenlabs.io"


def decode(path, sr):
    raw = subprocess.check_output(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path),
                                   "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"])
    samples = np.frombuffer(raw, dtype="<f4")
    if not np.isfinite(samples).all() or not np.any(samples):
        raise ValueError("Invalid or silent narration")
    return samples


def split_track(path, starts, count, sr):
    samples = decode(path, sr)
    indices = [round(t * sr) for t in starts]
    if (len(indices) != count or not indices or indices[0] != 0
            or any(a >= b for a, b in zip(indices, indices[1:] + [len(samples)]))):
        raise ValueError("Supply one increasing scene start per scene in seconds, starting at zero and within the audio")
    return np.split(samples, indices[1:])


def request(route, payload=None):
    key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    if not key:
        raise SystemExit("Set ELEVENLABS_API_KEY for Adeeb, use --narration with a finished track, or choose --provider gemini.")
    data = json.dumps(payload).encode() if payload else None
    req = urllib.request.Request(API + route, data=data,
                                 headers={"xi-api-key": key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as response:
            return response.read()
    except urllib.error.HTTPError as e:
        raise SystemExit(f"ElevenLabs HTTP {e.code}. Check voice access, API permissions and credits.") from None


def voice_id():
    explicit = os.getenv("ELEVENLABS_ADEEB_VOICE_ID", "").strip()
    if explicit:
        if not re.fullmatch(r"[A-Za-z0-9_-]+", explicit):
            raise ValueError("Expected an ElevenLabs voice ID")
        return explicit
    voices = json.loads(request("/v2/voices?search=Adeeb"))["voices"]
    matches = [v["voice_id"] for v in voices if v["name"].casefold() == VOICE.casefold()]
    if len(matches) != 1:
        raise SystemExit("Add Adeeb - Neutral and Natural to your voices or set ELEVENLABS_ADEEB_VOICE_ID.")
    return matches[0]


def generate(texts, cache, sr):
    voice = voice_id()
    cache = Path(cache)
    cache.mkdir(parents=True, exist_ok=True)
    clips = []
    for text in texts:
        payload = {"text": text, "model_id": os.getenv("ELEVENLABS_MODEL", "eleven_multilingual_v2")}
        digest = hashlib.sha256(json.dumps([voice, payload], sort_keys=True).encode()).hexdigest()
        path = cache / (digest + ".mp3")
        if not path.exists():
            audio = request(f"/v1/text-to-speech/{voice}?output_format=mp3_44100_128", payload)
            with tempfile.TemporaryDirectory(dir=cache) as tmp:
                candidate = Path(tmp) / "voice.mp3"
                candidate.write_bytes(audio)
                clip = decode(candidate, sr)
                candidate.replace(path)
        else:
            clip = decode(path, sr)
        clips.append(clip)
    return clips
