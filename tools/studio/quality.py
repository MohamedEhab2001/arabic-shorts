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
    return dict(frames=count, fps=fps, blocks=blocks, review=warnings,
                dimensions=[video["width"],video["height"]])


ACTIONS = {"inspect": inspect}
