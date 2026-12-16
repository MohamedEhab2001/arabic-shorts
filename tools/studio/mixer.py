"""Place licensed mono cues on a stereo bus before final loudness normalization."""
import math
from pathlib import Path
import subprocess

import numpy as np

from tools.sound import SR
from . import number
from .assets import resolve


def envelope(voice):
    # 10 ms RMS detector with fast attack and gradual release.
    step = SR // 100
    blocks = np.pad(voice, (0, -len(voice) % step)).reshape(-1, step)
    levels = np.sqrt((blocks**2).mean(axis=1))
    gain = 1.
    gains = []
    for level in levels:
        target = .24 if level > .018 else 1.
        gain += (target-gain) * (.65 if target < gain else .032)
        gains.append(gain)
    return np.interp(np.arange(len(voice)), np.arange(len(gains))*step, gains)


def decode(path, samples):
    result = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file",
        "-i", str(path), "-t", str(samples / SR), "-ar", str(SR), "-ac", "1", "-f", "f32le", "-"
    ], timeout=60)
    audio = np.frombuffer(result, dtype="<f4")[:samples]
    if not len(audio) or not np.isfinite(audio).all():
        raise ValueError("Invalid samples")
    return audio


def layers(home, base, voice, config):
    tracks = config["tracks"]
    if not isinstance(tracks, list) or not 1 <= len(tracks) <= 32:
        raise ValueError("Expected 1–32 tracks")
    bpm = number(config.get("bpm", 120), 20, 300)
    output = np.repeat(base[:, None], 2, axis=1)
    duck = envelope(voice)
    for track in tracks:
        if "beat" in track and "at" in track:
            raise ValueError("Choose beat or seconds")
        when = number(track["beat"]) * 60 / bpm if "beat" in track else number(track.get("at", 0))
        start = round(when * SR)
        if start >= len(base):
            raise ValueError("Track after end")
        asset = resolve(home, track)
        path = Path(asset["path"])
        if asset["kind"] != "sound" or path.suffix not in {".wav", ".mp3"}:
            raise ValueError("Expected sound")
        source = decode(path, len(base)-start)
        end = start + len(source)
        angle = (number(track.get("pan", 0), -1, 1)+1)*math.pi/4
        gain = 10**(number(track.get("db", -6), -80, 12)/20)
        if track.get("duck"):
            source = source * duck[start:end]
        output[start:end] += source[:, None] * gain * np.array([math.cos(angle), math.sin(angle)])
    return output


ACTIONS = {}
