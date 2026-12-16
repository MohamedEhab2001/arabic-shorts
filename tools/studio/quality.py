"""Constant-memory output inspection. Motion thresholds produce review hints only."""
from collections import deque
from fractions import Fraction
import json
from pathlib import Path
from statistics import median
import subprocess
import numpy as np
from . import number


def inspect(home, data):
    source = Path(data["video"]).resolve(strict=True)
    streams = json.loads(subprocess.check_output([
        "ffprobe","-v","error","-show_streams","-of","json", str(source)]))["streams"]
    video = next((s for s in streams if s["codec_type"] == "video"), None)
    if not video:
        raise ValueError("No video stream")
    fps = float(Fraction(video["avg_frame_rate"]))
    planned = [number(t) for t in data.get("cuts", [])]
    blocks, warnings = [], []
    audio = next((s for s in streams if s["codec_type"] == "audio"), None)
    if not audio and data.get("requireAudio", True):
        blocks.append("missing audio")
    if audio and all("duration" in s for s in (audio,video)):
        if abs(float(audio["duration"])-float(video["duration"])) > .15:
            warnings.append("check audio duration")
    history = deque(maxlen=15)
    previous, count, held = None, 0, 0
    command = ["ffmpeg","-v","error","-nostdin","-i",str(source),"-map","0:v:0",
               "-vf","scale=90:160:flags=area","-pix_fmt","gray","-f","rawvideo","-"]
    with subprocess.Popen(command, stdout=subprocess.PIPE) as process:
        while raw := process.stdout.read(14400):
            frame = np.frombuffer(raw, dtype=np.uint8).astype(np.int16)
            t = count / fps
            if not 8 < frame.mean() < 247 and len(warnings)<100:
                warnings.append({"type":"exposure","frame":count})
            if previous is not None:
                diff = float(np.abs(frame-previous).mean())
                held = held+1 if diff < .05 else 0
                if held == round(.5*fps) and len(warnings)<100:
                    warnings.append({"type":"hold","frame":count})
                if len(history)>=5 and diff>max(12,5*median(history)) and len(warnings)<100:
                    if all(abs(t-cut)>2/fps for cut in planned):
                        warnings.append({"type":"jump","frame":count})
                history.append(diff)
            previous = frame
            count += 1
    if process.returncode or not count:
        raise ValueError("Video decoding failed")
    layout(data, count / fps, blocks, warnings)
    if any(t >= count / fps for t in planned):
        blocks.append("cut outside video")
    sound = measure(source, blocks, warnings) if audio else None
    return dict(audio=sound, layoutChecked="layers" in data, frames=count, fps=fps, blocks=blocks, review=warnings,
                dimensions=[video["width"],video["height"]])


ACTIONS = {"inspect": inspect}


def layout(data, duration, blocks, warnings):
    """Validate supplied normalized screen rectangles over half-open intervals."""
    left, top, right, bottom = [number(x, 0, 1) for x in data.get("safe", [0, 0, 1, 1])]
    if left >= right or top >= bottom:
        raise ValueError("Empty safe area")
    active = []
    for item in sorted(data.get("layers", []), key=lambda layer: number(layer["start"])):
        start, end = number(item["start"]), number(item["end"])
        if start >= end or end > duration + .001:
            blocks.append("layer timing")
        x, y, w, h = [number(v, -10, 10) for v in item["rect"]]
        if w <= 0 or h <= 0 or x < left or y < top or x+w > right or y+h > bottom:
            blocks.append("outside safe area")
        if "fontHeight" in item and number(item["fontHeight"]) < .02:
            warnings.append("small mobile text")
        active = [entry for entry in active if entry[0] > start]
        if not item.get("overlay"):
            if any(x < r and y < b and x+w > l and y+h > t for _, l, t, r, b in active):
                blocks.append("layer overlap")
            active.append((end, x, y, x+w, y+h))
    last = 0
    for cue in data.get("captions", []):
        start, end = number(cue["start"]), number(cue["end"])
        if start < last or end <= start or end > duration + .001 or not cue["text"].strip():
            blocks.append("caption timing or text")
        elif len(cue["text"]) / (end-start) > 22:
            warnings.append("fast caption")
        last = end


def measure(source, blocks, warnings):
    process = subprocess.run([
        "ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-i", str(source), "-map", "0:a:0",
        "-af", "silencedetect=n=-48dB:d=0.8,loudnorm=print_format=json", "-f", "null", "-"
    ], capture_output=True, text=True, check=True)
    log = process.stderr
    stats = json.loads(log[log.rindex("{"):log.rindex("}")+1])
    silent = log.count("silence_start:")
    if silent:
        warnings.append("silence over 800 ms")
    if stats["input_tp"] == "-inf":
        blocks.append("silent audio")
    elif float(stats["input_tp"]) > -1:
        warnings.append("true peak over -1 dBTP")
    return dict(lufs=stats["input_i"], truePeak=stats["input_tp"], silences=silent)
