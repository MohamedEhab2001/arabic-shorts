"""Operator-only A/B audition. Defaults to a dry run, never used by scene handlers."""
import argparse
import json
import os
from pathlib import Path
import re
import wave

import numpy as np
from tools import channels, elevenlabs, voice_policy


def compare(channel, text, voices, limit, output=None):
    key = channels.slug(channel)
    channels.read(channels.data_root() / "channels" / key / "channel.json")
    text = text.strip()
    if not text or len(voices) != 2 or len(set(voices)) != 2 or not all(
        re.fullmatch(r"[A-Za-z0-9_-]+", item) for item in voices
    ):
        raise ValueError("Supply text and two different voice IDs")
    count = voice_policy.estimate([text] * 2, {"max_chars": limit})
    report = {"channel": key, "characters_upper_bound": count,
              "model": os.getenv("ELEVENLABS_MODEL", "eleven_v3"), "dry_run": output is None}
    if output is None:
        return report
    voice_policy.select("elevenlabs", None, key)
    cache = voice_policy.cache(channels.data_root(), {"channel": key}, "elevenlabs")
    output.mkdir(exist_ok=False)
    for label, voice in zip("AB", voices):
        samples, = elevenlabs.generate([text], cache, 44100, {"id": voice})
        with wave.open(str(output / f"{label}.wav"), "wb") as wav:
            wav.setparams((1, 2, 44100, 0, "NONE", ""))
            wav.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
        report[label] = {"duration": len(samples) / 44100, "peak": float(np.abs(samples).max())}
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("channel")
    parser.add_argument("textfile", type=Path)
    parser.add_argument("voices", nargs=2)
    parser.add_argument("--max-chars", type=int, required=True)
    parser.add_argument("--authorize-paid-output", type=Path, help="Explicitly synthesize both samples here")
    args = parser.parse_args()
    print(json.dumps(compare(args.channel, args.textfile.read_text(encoding="utf8"), args.voices,
                             args.max_chars, args.authorize_paid_output), indent=2))
