"""Blender-only offline scene adapter. Coordinates use Z up and metres."""
import json
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def cube(location, size, color):
    bpy.ops.mesh.primitive_cube_add(location=location)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    mat = bpy.data.materials.new("surface")
    mat.diffuse_color = (*color, 1)
    obj.data.materials.append(mat)
    return obj


def tank(job):
    cube((.65, 0, .6), (.6, 1.6, 1.2), (.93, .31, .06))
    mesh = bpy.data.metaballs.new("water")
    mesh.resolution = mesh.render_resolution = 5 / job["resolution"]
    obj = bpy.data.objects.new("surface", mesh)
    bpy.context.collection.objects.link(obj)
    mat = bpy.data.materials.new("water")
    mat.diffuse_color = (.02, .46, .86, 1)
    mesh.materials.append(mat)
    tracks = json.loads(Path("tracks.json").read_text())
    elements = [mesh.elements.new() for _ in tracks[0]]
    for item in elements:
        item.radius = job["spacing"] * 1.24

    def update(scene):
        for item, xyz in zip(elements, tracks[scene.frame_current - 1]):
            item.co = xyz

    bpy.app.handlers.frame_change_pre.append(update)
    update(bpy.context.scene)


def wall():
    tracks = json.loads(Path("tracks.json").read_text())
    for index, initial in enumerate(tracks[0]):
        if index:
            obj = cube(initial[:3], (.59, .58, .32), (.12, .38 + index % 3 * .05, .68))
            obj.modifiers.new("edges", "BEVEL").width = .015
        else:
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.55)
            obj = bpy.context.object
            mat = bpy.data.materials.new("sphere")
            mat.diffuse_color = (1, .25, .03, 1)
            obj.data.materials.append(mat)
        obj.rotation_mode = "QUATERNION"
        for frame, poses in enumerate(tracks, 1):
            x, y, z, qx, qy, qz, qw = poses[index]
            obj.location = x, y, z
            obj.rotation_quaternion = qw, qx, qy, qz
            for key in ("location", "rotation_quaternion"):
                obj.keyframe_insert(key, frame=frame)


def render(job):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.frame_end = job["frames"]
    scene.render.fps = 24
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 4
    scene.cycles.use_denoising = False
    scene.render.resolution_x = job["width"]
    scene.render.resolution_y = job["width"] * 9 // 16
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new("sky")
    scene.world.color = (.24, .30, .45)
    cube((0, 0, -.12), (40, 40, .24), (.13, .17, .21))
    for i in range(13):
        height = .7 + ((i * 13) % 7) * .42
        cube((i - 6, 6, height / 2), (.94, 1, height), (.19, .26, .34))
    bpy.ops.object.light_add(type='AREA', location=(-3, -3, 7))
    bpy.context.object.data.energy = 1200
    bpy.context.object.data.size = 4
    bpy.ops.object.camera_add(location=(6, -10, 5))
    scene.camera = bpy.context.object
    scene.camera.rotation_euler = (Vector((0, 0, 1.3)) - scene.camera.location).to_track_quat('-Z', 'Y').to_euler()
    if job["kind"] == "liquid":
        tank(job)
    else:
        wall()
    scene.render.filepath = str(Path.cwd() / "frame_")
    bpy.ops.render.render(animation=True)


render(json.loads(Path(sys.argv[-1]).read_text()))
