"""Export validated per-scene Whisper timestamps for existing word_times overrides."""
import argparse
import json
import math
from pathlib import Path
from tools.cues import token


def align(words, result):
    measured = [w for segment in result["segments"] for w in segment["words"] if token(w["word"])]
    expected = list(map(token, words))
    if not expected or not all(expected) or expected != [token(w["word"]) for w in measured]:
        raise ValueError("Transcript differs from caption. Review the recording before syncing.")
    times = []
    last = 0
    for word in measured:
        a, b = word["start"], word["end"]
        if not (last <= a < b and math.isfinite(b)):
            raise ValueError("Overlapping or invalid word timestamps")
        times.append([a, b])
        last = b
    return times


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("episode", type=Path)
    parser.add_argument("scene")
    parser.add_argument("variant")
    parser.add_argument("clip", type=Path, help="Trimmed, unretimed scene audio")
    parser.add_argument("--model", default="small")
    parser.add_argument("--language", default="ar")
    args = parser.parse_args()
    ep = json.loads(args.episode.read_text(encoding="utf8"))
    sc = next(s for s in ep["scenes"] if s["id"] == args.scene)
    text = (sc.get("caption") or {}).get(args.variant) or sc["say"][args.variant]
    import whisper
    result = whisper.load_model(args.model).transcribe(str(args.clip), language=args.language,
                                                       word_timestamps=True, fp16=False)
    print(json.dumps({"word_times":{args.variant:align(text.split(), result)}}))


if __name__ == "__main__":
    main()
