"""Finish local shot plates in Blender without changing the episode renderer."""
import json
import math
import os
from pathlib import Path
import tempfile
import time

from PIL import Image

from .. import usage
from .backends import command
from .finish import Overlay, apply_post
from .manifest import HERE, MEDIA, load


def shot_times(clips, fps, count, frames):
    """Attribute measured Blender work to the clip owning each sampled frame."""
    if len(frames) != count:
        raise ValueError("Missing Blender timings")
    result = []
    i = 0
    for index, clip in enumerate(clips):
        start, seconds = i, 0
        while i < count and i / fps < clip["end"]:
            item = frames[i]
            cost = item.get("seconds")
            if (item.get("frame") != i or not isinstance(cost, (float, int))
                    or not math.isfinite(cost) or cost < 0):
                raise ValueError(f"Invalid Blender timing at frame {i}")
            seconds += cost
            i += 1
        result.append(dict(shot=index + 1, start=clip["start"], end=clip["end"],
                           frames=i - start, render_seconds=round(seconds, 6)))
    return result


def plates(opts, data, source, work, count, quality=None):
    media = {k: str(source.parent / data[k]) for k in MEDIA if k in data}
    resolved = work / "resolved.json"
    resolved.write_text(json.dumps(data | media), encoding="utf8")
    timeline = work / "timeline.jsonl"
    if quality:
        command(["node", HERE / "quality.mjs", resolved, quality, timeline])
    else:
        command(["node", HERE / "export.mjs", resolved, timeline])
    if not opts.frames:
        art = [opts.art.resolve()] if opts.art else []
        command(["node", HERE / "browser.mjs", resolved, work, "light", *art])
        return work / "frames"
    directory = opts.frames.resolve()
    if len(list(directory.glob("*.png"))) != count:
        raise ValueError(f"Expected {count} source PNGs")
    for i in range(count):
        path = directory / f"{i:06d}.png"
        with Image.open(path) as frame:
            if frame.format != "PNG" or frame.size != (data["width"], data["height"]):
                raise ValueError(f"Plate dimensions or format mismatch in {path.name}")
    return directory


def overlay(data, root, work):
    target = work / "overlay"
    target.mkdir()
    draw = Overlay(data, root)
    with (work / "timeline.jsonl").open(encoding="utf8") as stream:
        for line in stream:
            row = json.loads(line)
            canvas = Image.new("RGBA", (data["width"], data["height"]))
            draw.apply(canvas, row)
            canvas.save(target / f"{row['frame']:06d}.png")
    return str(target)


def make(opts):
    started = time.perf_counter()
    source = Path(opts.episode).resolve()
    if source.is_dir():
        source /= "shot.json"
    if not source.is_file() or source.suffix.lower() != ".json":
        raise ValueError("Expected a local v1 shot manifest for --backend blender")
    if opts.provider or opts.piper_model or opts.narration or opts.channel or opts.scene_starts:
        raise ValueError("Use local audio and speech in the shot manifest")
    if opts.frames and (opts.art or opts.cast):
        raise ValueError("Prepainted frames already include artwork and cast")
    if opts.art and (not opts.art.is_file() or opts.art.suffix != ".mjs"):
        raise ValueError("Expected a trusted local .mjs artwork module")
    if opts.lookdev and not opts.lookdev.is_file():
        raise ValueError("Expected a local lookdev JSON")
    data = load(source, opts.cast, opts.art is not None)
    fps = data["fps"]
    if opts.fps is not None and opts.fps != fps:
        raise ValueError("Set the source fps on the shot manifest")
    count = round(data["duration"] * fps)
    w, h = (1080, 1920) if data["width"] < data["height"] else (1920, 1080)
    output = (opts.output or source.with_suffix(".mp4")).absolute()
    sidecar = output.with_suffix(".usage.json")
    quality = output.with_suffix(".quality.json") if opts.quality_check else None
    archive = opts.archive.absolute() if opts.archive else None
    if (output.suffix.lower() != ".mp4" or output.exists() or sidecar.exists()
            or output.is_symlink() or sidecar.is_symlink()):
        raise ValueError("Choose an unused .mp4 path and usage sidecar")
    if quality and (quality.exists() or quality.is_symlink() or archive == quality
                    or archive and quality in archive.parents):
        raise ValueError("Choose an unused .quality.json sidecar separate from the archive")
    if archive and (archive.exists() or archive.is_symlink() or archive in output.parents
                    or archive in (output, sidecar) or output in archive.parents
                    or sidecar in archive.parents):
        raise ValueError("Choose a separate unused archive directory")
    output.parent.mkdir(parents=True, exist_ok=True)
    if archive:
        archive.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp, tempfile.TemporaryDirectory(
            dir=archive.parent if archive else tmp) as render_tmp:
        work, finish = Path(tmp), Path(render_tmp) / "finish"
        input_dir = plates(opts, data, source, work, count, quality)
        tool = HERE.parent / "blender" / "comp.py"
        argv = [os.getenv("BLENDER_PATH") or "blender", "-b", "--factory-startup",
                "--disable-autoexec", "-t", "4", "--python-exit-code", "1", "-P", tool,
                "--", input_dir, finish, "--fps", str(fps)]
        if not archive:
            argv.append("--no-exr")
        if opts.lookdev:
            argv.extend(["--look", opts.lookdev.resolve()])
        command(argv)
        info = json.loads((finish / "blender.json").read_text(encoding="utf8"))
        shots = shot_times(data["clips"], fps, count, info.get("frames", []))
        movie = work / "delivery.mp4"
        job = dict(frames=str(finish / "png"), count=count, fps=fps,
                   width=w, height=h, outputFps=30, output=str(movie))
        if data.get("post"):
            # Retain the original Blender archive. Transform only display copies.
            display = work / "display"
            display.mkdir()
            for index in range(count):
                name = f"{index:06d}.png"
                with Image.open(finish / "png" / name) as frame:
                    apply_post(frame.convert("RGB"), data["post"]).save(display / name)
            job["frames"] = str(display)
        if "audio" in data:
            job["audio"] = str(source.parent / data["audio"])
        if data.get("labels") or data.get("logo") or data.get("captions"):
            job["overlay"] = overlay(data, source.parent, work)
        request = work / "job.json"
        request.write_text(json.dumps(job), encoding="utf8")
        encoded = json.loads(command(["node", HERE.parents[1] / "engine" / "encoder.js", request]))
        report = dict(backend="blender", output=str(output), usage=str(sidecar),
                      archive=str(archive) if archive else None,
                      source_fps=fps, source_frames=count, width=w, height=h, fps=30,
                      frames=encoded["frames"], duration=encoded["duration"], codec=encoded["codec"],
                      pixel_format=encoded["format"], crf=encoded["crf"],
                      timing_scope="Blender frames per clip, excluding startup and encoding",
                      shots=shots, elapsed_seconds=round(time.perf_counter() - started, 3))
        if quality:
            report["quality"] = str(quality)
        if archive:
            finish.rename(archive)
        movie.rename(output)
        usage.save(sidecar, report)
    return report
