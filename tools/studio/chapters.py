"""Join local, fully rendered chapters. Normalize mixed styles and aspect ratios."""
import json
from pathlib import Path
import subprocess
import tempfile
from tools.channels import slug
from . import text


def probe(file):
    info = json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams",
                                               "-show_format","-of","json",str(file)]))
    if not {"audio","video"} <= {s["codec_type"] for s in info["streams"]}:
        raise ValueError("Expected narrated video")
    return float(info["format"]["duration"])


def compose(home, data):
    width, height = {"vertical":(1080,1920), "wide":(1920,1080)}[data["aspect"]]
    target = home / slug(data["id"])
    if target.exists() or target.is_symlink() or not data["chapters"]:
        raise ValueError("Use a fresh output ID and nonempty chapters")
    cursor, marks = 0, []
    with tempfile.TemporaryDirectory(dir=home) as directory:
        work = Path(directory)
        inputs = []
        for i, chapter in enumerate(data["chapters"]):
            file = Path(chapter["video"]).resolve(strict=True)
            probe(file)
            part = work / f"{i}.mp4"
            vf = (f"scale={width}:{height}:force_original_aspect_ratio=decrease,"
                  f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30")
            subprocess.run(["ffmpeg","-nostdin","-v","error","-i",str(file),"-map","0:v:0","-map","0:a:0",
                            "-vf",vf,"-pix_fmt","yuv420p","-c:v","libx264","-preset","veryfast",
                            "-c:a","aac","-ar","48000","-ac","2","-af","apad","-shortest",str(part)],check=True)
            marks.append(dict(title=text(chapter["title"]),start=round(cursor,3)))
            cursor += probe(part)
            inputs.append(f"file {part.name}")
        (work/"parts.txt").write_text("\n".join(inputs))
        final = work/"feature.mp4"
        subprocess.run(["ffmpeg","-v","error","-nostdin","-f","concat","-safe","1","-i",str(work/"parts.txt"),
                        "-c","copy","-movflags","+faststart",str(final)],check=True)
        duration = probe(final)
        bundle = work/"bundle"
        bundle.mkdir()
        final.rename(bundle/final.name)
        (bundle/"chapters.json").write_text(json.dumps(marks, ensure_ascii=False))
        bundle.rename(target)
    return dict(video=str(target/final.name), chapters=marks, seconds=duration)


ACTIONS = {"compose": compose}
