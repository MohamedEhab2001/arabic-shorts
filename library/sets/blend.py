"""Bake registered views and floor marks into an editable environment."""
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'tools' / 'lookdev'))
import environment


def xyz(v):
    return Vector((v[0], -v[2], v[1]))


def export(src, dest, layout):
    if not bpy.app.background or bpy.data.filepath or not bpy.app.factory_startup:
        raise RuntimeError('Use a new, factory startup Blender background process')
    if dest.exists() or dest.is_symlink() or dest.suffix != '.blend':
        raise ValueError('Specify a new .blend file')
    data = src.read_bytes()
    model = json.loads(data)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    environment.build(scene, model)
    scene['environment_sha256'] = hashlib.sha256(data).hexdigest()
    blocking = bpy.data.collections.new('Blocking')
    scene.collection.children.link(blocking)
    for mark in layout['marks']:
        obj = bpy.data.objects.new(mark['id'], None)
        obj.empty_display_type = 'CIRCLE'
        obj.empty_display_size = .23
        obj.location = xyz(mark['at'])
        obj['yaw'] = mark['yaw']
        blocking.objects.link(obj)
    scene.camera.name = 'wide'
    for key, view in layout['cameras'].items():
        if key == 'wide':
            continue
        obj = scene.camera.copy()
        obj.data = scene.camera.data.copy()
        obj.name = key
        obj.location = xyz(view['from'])
        obj.rotation_euler = (xyz(view['to'])-obj.location).to_track_quat('-Z', 'Y').to_euler()
        obj.data.lens = 12 / math.tan(math.radians(view['fov']) / 2)
        blocking.objects.link(obj)
    if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(dest), compress=True):
        raise RuntimeError('Could not save environment')
    bpy.ops.wm.open_mainfile(filepath=str(dest), use_scripts=False)
    scene = bpy.context.scene
    if (scene['environment_sha256'] != hashlib.sha256(data).hexdigest()
            or sum(obj.type == 'MESH' for obj in scene.objects) != len(model['meshes'])
            or {obj.get('solid_id') for obj in scene.objects if 'solid_id' in obj}
            != {solid['id'] for solid in model['solids']}):
        raise RuntimeError('Scene verification failed')
    for key, view in layout['cameras'].items():
        cam = scene.objects[key]
        axis = (xyz(view['to'])-cam.location).normalized()
        if ((cam.location-xyz(view['from'])).length > .0001
                or axis.dot(cam.rotation_euler.to_quaternion() @ Vector((0, 0, -1))) < .99999
                or not math.isclose(math.degrees(cam.data.angle_y), view['fov'], rel_tol=1e-5)):
            raise RuntimeError('Camera verification failed')
    for mark in layout['marks']:
        if (scene.objects[mark['id']].location-xyz(mark['at'])).length > .0001:
            raise RuntimeError('Stage mark verification failed')


if __name__ == '__main__':
    source, target, spec = sys.argv[sys.argv.index('--')+1:]
    export(Path(source), Path(target), json.loads(spec))
