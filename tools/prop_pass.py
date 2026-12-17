"""Optional Blender background pass. Run with --factory-startup in a fresh process."""
import json
import sys
from pathlib import Path

import bpy
from mathutils import Matrix


def part(scene, spec):
    mesh = bpy.data.meshes.new("part")
    mesh.from_pydata(spec["vertices"], [], spec["faces"])
    if mesh.validate():
        raise ValueError("Invalid mesh")
    shape = bpy.data.objects.new("part", mesh)
    scene.collection.objects.link(shape)
    material = bpy.data.materials.new("glaze")
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*spec["color"], 1)
    shader.inputs["Roughness"].default_value = spec["roughness"]
    mesh.materials.append(material)
    return shape


def render(job, output):
    if not bpy.app.background or job["version"] != 1:
        raise ValueError("Expected a v1 prop pass in Blender background mode")
    output.mkdir(parents=True, exist_ok=False)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x = job["width"]
    scene.render.resolution_y = job["height"]
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.fps = job["fps"]
    scene.world = bpy.data.worlds.new("sky")
    scene.world.color = (.25, .26, .35)
    span = job["span"]
    bpy.ops.object.camera_add(location=(0, -3 * span, 0), rotation=(1.57079632679, 0, 0))
    scene.camera = bpy.context.object
    scene.camera.data.type = "ORTHO"
    scene.camera.data.ortho_scale = span
    for x, y, z, energy in [(-1, -2, 2, 110), (1, 1, 1, 65)]:
        bpy.ops.object.light_add(type="AREA", location=(x * span, y * span, z * span))
        lamp = bpy.context.object
        lamp.data.energy = energy * span**2
        lamp.data.size = span
        lamp.rotation_euler = (-lamp.location).to_track_quat("-Z", "Y").to_euler()
    objects = [part(scene, spec) for spec in job["parts"]]
    convert = Matrix.Rotation(1.57079632679, 4, 'X')
    for index, columns in enumerate(job["transforms"]):
        scene.frame_set(index + 1)
        matrix = Matrix([columns[i:i+4] for i in range(0, 16, 4)]).transposed()
        for obj in objects:
            obj.matrix_world = convert @ matrix
        scene.render.filepath = str(output / f"{index:06}.png")
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    source, destination = sys.argv[sys.argv.index("--") + 1:]
    render(json.loads(Path(source).read_text(encoding="utf8")), Path(destination).resolve())
