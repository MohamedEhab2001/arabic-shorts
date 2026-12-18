"""Run from Blender on an active camera scene. Never saves the input blend."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import statistics
import sys
import time

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from spec import LIGHTS, read_look


def apply_look(scene, spec):
    for obj in scene.objects:
        if obj.type == "LIGHT":
            obj.hide_render = True
    for name in LIGHTS:
        config = spec[name]
        data = bpy.data.lights.new(name, type="SUN")
        data.energy = config["energy"]
        data.angle = math.radians(config["angleDegrees"])
        data.color = config["color"]
        obj = bpy.data.objects.new(name, data)
        obj.rotation_euler = Vector(config["direction"]).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(obj)
    fog = spec["fog"]
    if fog["density"]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=fog["center"])
        box = bpy.context.object
        box.name = "Lighting study volume"
        box.scale = fog["size"]
        mat = bpy.data.materials.new("Haze")
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        nodes.clear()
        scatter = nodes.new("ShaderNodeVolumeScatter")
        scatter.inputs["Density"].default_value = fog["density"]
        scatter.inputs["Color"].default_value = (*fog["color"], 1)
        output = nodes.new("ShaderNodeOutputMaterial")
        mat.node_tree.links.new(scatter.outputs["Volume"], output.inputs["Volume"])
        box.data.materials.append(mat)
    scene.view_settings.view_transform = spec["grade"]["transform"]
    scene.view_settings.exposure = spec["grade"]["exposure"]


def configure(scene, args):
    if args.engine == "cycles-cpu":
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
    if args.engine == "eevee":
        for engine in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
            try:
                scene.render.engine = engine
                break
            except TypeError:
                continue
        else:
            raise RuntimeError("This Blender build has no EEVEE engine")
    cycles = scene.render.engine == "CYCLES"
    if args.no_denoise and cycles:
        scene.cycles.use_denoising = False
    target = scene.cycles if cycles else getattr(scene, "eevee", None)
    prop = "samples" if cycles else "taa_render_samples"
    supported = (cycles or "EEVEE" in scene.render.engine) and hasattr(target, prop)
    if args.samples is not None:
        if not supported:
            raise RuntimeError("This engine does not expose the requested samples control")
        setattr(target, prop, args.samples)
    return getattr(target, prop) if supported else None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--png", type=Path)
    parser.add_argument("--look", type=Path)
    parser.add_argument("--plate", type=Path)
    parser.add_argument("--depth", type=Path)
    parser.add_argument("--plane-y", type=float, default=0)
    parser.add_argument("--step", type=int, default=5)
    parser.add_argument("--repeat", type=int, default=3)
    parser.add_argument("--frame", type=int)
    parser.add_argument("--engine", choices=("scene", "cycles-cpu", "eevee"), default="scene")
    parser.add_argument("--samples", type=int)
    parser.add_argument("--no-denoise", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    if not 1 <= args.repeat <= 100 or args.samples is not None and not 1 <= args.samples <= 4096:
        parser.error("Use 1–100 repeats and 1–4096 samples")
    for path, suffix in ((args.output, ".json"), (args.png, ".png")):
        if path is not None:
            if path.suffix.lower() != suffix or path.exists() or path.is_symlink():
                parser.error(f"Choose an unused {suffix} path")
            path.parent.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    if not scene.camera:
        parser.error("The active scene needs a camera")
    if args.frame is not None:
        scene.frame_set(args.frame)
    if (args.plate is None) != (args.depth is None):
        parser.error("Provide both --plate and --depth")
    if args.plate:
        from relief import add_relief
        if not math.isfinite(args.plane_y) or not 1 <= args.step <= 128:
            parser.error("Invalid plane or grid step")
        add_relief(scene, args.plate, args.depth, args.plane_y, args.step)
    samples = configure(scene, args)
    if args.look:
        apply_look(scene, read_look(args.look))
    render = scene.render
    durations = []
    for _ in range(args.repeat):
        start = time.perf_counter()
        status = bpy.ops.render.render(write_still=False)
        durations.append(time.perf_counter() - start)
        if "FINISHED" not in status:
            raise RuntimeError("Incomplete render")
    if args.png:
        render.image_settings.file_format = "PNG"
        bpy.data.images["Render Result"].save_render(str(args.png.resolve()), scene=scene)
    cpu = render.engine == "CYCLES" and scene.cycles.device == "CPU"
    result = dict(version=1, blender=bpy.app.version_string, engine=render.engine,
                  denoise=scene.cycles.use_denoising if render.engine == "CYCLES" else None,
                  device="CPU" if cpu else "unverified", samples=samples, frame=scene.frame_current,
                  canvas=[n * render.resolution_percentage // 100 for n in
                          (render.resolution_x, render.resolution_y)],
                  lookHash=hashlib.sha256(args.look.read_bytes()).hexdigest() if args.look else None,
                  seconds=durations, medianSeconds=statistics.median(durations))
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(result, out, indent=2, allow_nan=False)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
