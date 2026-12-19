"""Run from Blender on an active camera scene. Never saves the input blend."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import statistics
import sys
import time

if __package__:
    from .spec import LIGHTS, read_look
else:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from spec import LIGHTS, read_look


GPU_BACKENDS = ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI")


def discover(preferences, backend="AUTO"):
    """Snapshot live Cycles enumeration. Saved preferences can include unplugged cards."""
    if backend not in ("AUTO", *GPU_BACKENDS):
        raise ValueError("Unknown GPU backend")
    supported = {entry[0] for entry in preferences.get_device_types(None)}
    devices, errors = [], {}
    for kind in (GPU_BACKENDS if backend == "AUTO" else (backend,)):
        if kind not in supported:
            if backend != "AUTO":
                errors[kind] = "Unavailable in this Blender build"
            continue
        try:
            # Cycles can reallocate Blender's device collection between queries.
            entries = [dict(backend=kind, deviceName=d.name, deviceId=d.id)
                       for d in preferences.get_devices_for_type(kind)
                       if d.type == kind and d.id]
        except (TypeError, RuntimeError, ValueError) as exc:
            errors[kind] = str(exc)
            continue
        devices.extend(entries)
    return devices, errors


def select_gpu(scene, preferences, backend="AUTO", selector=None):
    devices, errors = discover(preferences, backend)
    if selector is not None:
        if not selector.strip():
            raise ValueError("Empty GPU selector")
        exact = [d for d in devices if d["deviceId"] == selector]
        devices = exact or [d for d in devices if selector.casefold() in d["deviceName"].casefold()]
    if not devices:
        raise RuntimeError(f"No matching Cycles GPU for {backend} ({selector or 'any'}). "
                           f"Discovery errors: {errors}. Use --list-devices or explicit --engine cycles-cpu.")
    chosen = devices[0]
    if selector and sum(d["backend"] == chosen["backend"] for d in devices) > 1:
        raise RuntimeError("Ambiguous GPU name. Select a deviceId from --list-devices")
    preferences.compute_device_type = chosen["backend"]
    for d in preferences.devices:
        d.use = d.type == chosen["backend"] and d.id == chosen["deviceId"]
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    verify_gpu(scene, preferences, chosen)
    return chosen


def verify_gpu(scene, preferences, chosen):
    active = preferences.get_num_gpu_devices()
    enabled = [(d.type, d.id) for d in preferences.devices if d.use]
    if (scene.render.engine != "CYCLES" or scene.cycles.device != "GPU" or
            preferences.compute_device_type != chosen["backend"] or active != 1 or
            enabled != [(chosen["backend"], chosen["deviceId"])]):
        raise RuntimeError("Cycles lost the requested GPU or enabled a second device. No benchmark recorded.")


def measure(render, repeat, target, verify=None):
    durations = []
    for _ in range(repeat):
        if verify:
            verify()
        start = time.perf_counter()
        status = render(write_still=False)
        elapsed = time.perf_counter() - start
        if "FINISHED" not in status:
            raise RuntimeError("Incomplete render")
        if verify:
            verify()
        durations.append(elapsed)
    median = statistics.median(durations)
    return dict(seconds=durations, medianSeconds=median, targetSeconds=target,
                meetsTarget=median <= target)


def apply_look(scene, spec):
    import bpy
    from mathutils import Vector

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
    import bpy
    parser = argparse.ArgumentParser(allow_abbrev=False)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--list-devices", action="store_true")
    parser.add_argument("--gpu-backend", type=str.upper, choices=("AUTO", *GPU_BACKENDS), default="AUTO")
    parser.add_argument("--gpu-device", help="Exact persistent device ID or unique partial name")
    parser.add_argument("--target-seconds", type=float, default=6.0)
    parser.add_argument("--png", type=Path)
    parser.add_argument("--look", type=Path)
    parser.add_argument("--plate", type=Path)
    parser.add_argument("--depth", type=Path)
    parser.add_argument("--plane-y", type=float, default=0)
    parser.add_argument("--step", type=int, default=5)
    parser.add_argument("--repeat", type=int, default=3)
    parser.add_argument("--frame", type=int)
    parser.add_argument("--engine", choices=("scene", "cycles-cpu", "cycles-gpu", "eevee"), default="scene")
    parser.add_argument("--samples", type=int)
    parser.add_argument("--no-denoise", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    if not args.list_devices and not args.output:
        parser.error("A benchmark requires --output")
    if not args.list_devices and args.engine != "cycles-gpu" and (
            args.gpu_backend != "AUTO" or args.gpu_device is not None):
        parser.error("GPU selection requires --engine cycles-gpu")
    if not math.isfinite(args.target_seconds) or args.target_seconds <= 0:
        parser.error("Use a finite, positive --target-seconds")
    if not 1 <= args.repeat <= 100 or args.samples is not None and not 1 <= args.samples <= 4096:
        parser.error("Use 1–100 repeats and 1–4096 samples")
    for path, suffix in ((args.output, ".json"), (args.png, ".png")):
        if path is not None:
            if path.suffix.lower() != suffix or path.exists() or path.is_symlink():
                parser.error(f"Choose an unused {suffix} path")
            path.parent.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    chosen = None
    if args.engine == "cycles-gpu" or args.list_devices:
        cycles = bpy.context.preferences.addons.get("cycles")
        if not cycles:
            raise RuntimeError("Cycles is unavailable in this Blender build")
        prefs = cycles.preferences
        if args.list_devices:
            devices, errors = discover(prefs, args.gpu_backend)
            result = dict(version=1, blender=bpy.app.version_string, devices=devices, errors=errors)
            if args.output:
                with args.output.open("x", encoding="utf-8") as out:
                    json.dump(result, out, indent=2, allow_nan=False)
            print(json.dumps(result))
            return
        chosen = select_gpu(scene, prefs, args.gpu_backend, args.gpu_device)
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
    check = (lambda: verify_gpu(scene, prefs, chosen)) if chosen else None
    timings = measure(bpy.ops.render.render, args.repeat, args.target_seconds, check)
    if args.png:
        render.image_settings.file_format = "PNG"
        bpy.data.images["Render Result"].save_render(str(args.png.resolve()), scene=scene)
    cpu = render.engine == "CYCLES" and scene.cycles.device == "CPU"
    result = dict(version=1, blender=bpy.app.version_string, engine=render.engine,
                  denoise=scene.cycles.use_denoising if render.engine == "CYCLES" else None,
                  device="GPU" if chosen else "CPU" if cpu else "unverified", samples=samples, frame=scene.frame_current,
                  canvas=[n * render.resolution_percentage // 100 for n in
                          (render.resolution_x, render.resolution_y)],
                  lookHash=hashlib.sha256(args.look.read_bytes()).hexdigest() if args.look else None,
                  **(chosen or {}), **timings)
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(result, out, indent=2, allow_nan=False)
    print(json.dumps(result))


if __name__ == "__main__":
    main()
