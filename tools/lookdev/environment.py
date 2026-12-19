"""Import a baked Y-up, metre-scale environment into a fresh Blender process.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
    -P tools/lookdev/environment.py -- scene.json output.blend
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile

if __package__:
    from . import paint
else:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import paint


def _number(value):
    return type(value) in (float, int) and math.isfinite(value) and abs(value) <= 3.4e38


def _array(values, size):
    return isinstance(values, list) and len(values) == size and all(map(_number, values))


def _color(value):
    if not isinstance(value, str) or not re.fullmatch(r'#[0-9a-fA-F]{6}', value):
        raise ValueError(f'Expected an sRGB hex color, got {value!r}')
    return paint._linear(c/255 for c in bytes.fromhex(value[1:]))


def _xyz(v):
    return v[0], -v[2], v[1]


def validate(doc):
    """Check the complete input before touching Blender data."""
    if not isinstance(doc, dict) or type(doc.get('version')) is not int or doc['version'] != 1:
        raise ValueError('Expected version 1 environment')
    paint._look(doc.get('look'))
    if type(doc.get('seed')) is not int or not 0 <= doc['seed'] <= 4294967295:
        raise ValueError('Expected integer seed')
    camera = doc.get('camera')
    if (not isinstance(camera, dict) or not all(_array(camera.get(k), 3) for k in ('from', 'to'))
            or math.dist(camera['from'][::2], camera['to'][::2]) <= 1e-5
            or not _number(camera.get('fov')) or not 5 <= camera['fov'] <= 140):
        raise ValueError('Expected distinct camera positions and vertical FOV in degrees')
    if not all(isinstance(doc.get(k), list) for k in ('meshes', 'lights', 'solids')) or not doc['meshes']:
        raise ValueError('Expected meshes, lights and solids arrays with at least one mesh')
    for i, m in enumerate(doc['meshes']):
        if not isinstance(m, dict) or not isinstance(m.get('group'), str) or not m['group'].strip():
            raise ValueError(f'Mesh {i} needs a group')
        p, n, idx = (m.get(k) for k in ('positions', 'normals', 'indices'))
        if (not isinstance(p, list) or len(p) < 9 or len(p) % 3 or not _array(p, len(p))
                or not _array(n, len(p)) or not isinstance(idx, list) or not idx or len(idx) % 3
                or any(type(v) is not int or not 0 <= v < len(p)//3 for v in idx)):
            raise ValueError(f'Malformed triangle data on mesh {i}')
        if (any(not _number(m.get(k)) or not 0 <= m[k] <= 1 for k in ('rough', 'metal'))
                or not _number(m.get('glow')) or m['glow'] < 0):
            raise ValueError(f'Invalid material on mesh {i}')
        _color(m.get('color'))
    for i, lamp in enumerate(doc['lights']):
        if (not isinstance(lamp, dict) or not _array(lamp.get('at'), 3)
                or not _number(lamp.get('power')) or lamp['power'] <= 0
                or not _number(lamp.get('range')) or lamp['range'] <= 0):
            raise ValueError(f'Invalid point light {i}')
        _color(lamp.get('color'))
    ids = set()
    for i, box in enumerate(doc['solids']):
        if (not isinstance(box, dict) or not isinstance(box.get('id'), str) or not box['id'].strip() or box['id'] in ids
                or not all(_array(box.get(k), 3) for k in ('min', 'max'))
                or any(a >= b for a, b in zip(box['min'], box['max']))):
            raise ValueError(f'Invalid collision bounds {i}')
        ids.add(box['id'])


def _material(image, look, rough, metal, glow):
    """Reuse the shared paint graph, replacing the UV pigment with editable object color."""
    mat = paint.material(image, look)
    mat.name = f'Paint {look} · rough {rough:g} metal {metal:g} glow {glow:g}'
    tree = mat.node_tree
    tex = next(n for n in tree.nodes if n.type == 'TEX_IMAGE')
    coords = next(n for n in tree.nodes if n.type == 'TEX_COORD')
    surface = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    tree.nodes.remove(tex)
    info = tree.nodes.new('ShaderNodeObjectInfo')
    info.location = (-840, 760)
    info.label = 'Object display color'
    pigment = next(n for n in tree.nodes if n.label == 'Paint')
    tree.links.new(info.outputs['Color'], pigment.inputs[0])
    # This format has no UVs. Object coordinates keep the grain fixed to a moving mesh.
    for link in list(coords.outputs['UV'].links):
        tree.links.new(coords.outputs['Object'], link.to_socket)
    surface.inputs['Roughness'].default_value = rough
    surface.inputs['Metallic'].default_value = metal
    if glow:
        emission = surface.inputs['Emission Color']
        add = tree.nodes.new('ShaderNodeVectorMath')
        add.location = (740, 70)
        add.operation = 'MULTIPLY_ADD'
        add.label = 'Glow plus painted fill'
        tree.links.new(info.outputs['Color'], add.inputs[0])
        add.inputs[1].default_value = (glow,)*3
        tree.links.new(emission.links[0].from_socket, add.inputs[2])
        tree.links.new(add.outputs[0], emission)
        mat.cycles.emission_sampling = 'AUTO'
    return mat


def _mesh(m, i, collection, mat):
    import bpy
    name = f"{m['group']} {i+1:04d}"
    mesh = bpy.data.meshes.new(name)
    pos, idx, normals = m['positions'], m['indices'], m['normals']
    points = [_xyz(pos[j:j+3]) for j in range(0, len(pos), 3)]
    # Centre each origin on its own bounds. Rotations stay local when editing.
    center = tuple((min(axis) + max(axis))*.5 for axis in zip(*points))
    mesh.from_pydata([(x-center[0], y-center[1], z-center[2]) for x, y, z in points],
                     [], [idx[j:j+3] for j in range(0, len(idx), 3)], shade_flat=False)
    mesh.update()
    if mesh.validate():
        raise ValueError(f'Blender had to repair invalid geometry on {name}')
    mesh.normals_split_custom_set_from_vertices(
        [_xyz(normals[j:j+3]) for j in range(0, len(normals), 3)])
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = center
    obj.color = (*_color(m['color']), 1)
    collection.objects.link(obj)


def _sky(scene, look):
    """Show the preset horizon to the camera without changing the shared sky fill."""
    preset = paint._look(look)
    tree = scene.world.node_tree
    output = next(n for n in tree.nodes if n.type == 'OUTPUT_WORLD')
    fill = output.inputs['Surface'].links[0].from_socket

    def node(kind, x, y):
        n = tree.nodes.new('ShaderNode' + kind)
        n.location = (x, y)
        return n

    coord = node('TexCoord', -1200, -240)
    split = node('SeparateXYZ', -980, -240)
    tree.links.new(coord.outputs['Generated'], split.inputs[0])
    height = node('MapRange', -770, -240)
    height.interpolation_type = 'SMOOTHSTEP'
    height.inputs['From Min'].default_value = -.04
    height.inputs['From Max'].default_value = .36
    tree.links.new(split.outputs['Z'], height.inputs['Value'])
    horizon = node('MixRGB', -540, -240)
    horizon.inputs[1].default_value = (*paint._linear(preset['horizon']), 1)
    horizon.inputs[2].default_value = (*paint._linear(preset['sky']), 1)
    tree.links.new(height.outputs['Result'], horizon.inputs[0])
    sky = node('Background', -300, -240)
    tree.links.new(horizon.outputs[0], sky.inputs['Color'])
    light = node('LightPath', -300, 460)
    mix = node('MixShader', 100, 0)
    tree.links.new(light.outputs['Is Camera Ray'], mix.inputs[0])
    tree.links.new(fill, mix.inputs[1])
    tree.links.new(sky.outputs[0], mix.inputs[2])
    output.location = (360, 0)
    tree.links.new(mix.outputs[0], output.inputs['Surface'])


def build(scene, doc):
    """Populate an empty scene. Caller owns the scene and decides whether to save."""
    import bpy
    from mathutils import Vector
    validate(doc)
    if scene.objects:
        raise ValueError('Expected an empty scene')
    scene['environment_seed'] = str(doc['seed'])
    scene['environment_look'] = doc['look']
    scene.unit_settings.system = 'METRIC'
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 32
    # OIDN is optional in Blender builds. Keep the file renderable without it.
    scene.cycles.use_denoising = False
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.render.resolution_percentage = 100
    scene.render.fps = 30
    scene.view_settings.view_transform = 'Standard'
    paint.setup_studio(scene, doc['look'])
    _sky(scene, doc['look'])
    spec = doc['camera']
    cam = bpy.data.objects.new('Environment view', bpy.data.cameras.new('Environment view'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = _xyz(spec['from'])
    cam.rotation_euler = (Vector(_xyz(spec['to'])) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.sensor_fit = 'VERTICAL'
    cam.data.sensor_height = 24
    cam.data.lens = 12 / math.tan(math.radians(spec['fov'])/2)
    cam.data.clip_start = .01
    cam.data.clip_end = 1000
    if not math.isclose(cam.data.angle_y, math.radians(spec['fov']), rel_tol=1e-5):
        raise ValueError('FOV outside Blender camera limits')

    def collection(name):
        group = bpy.data.collections.new(name)
        scene.collection.children.link(group)
        return group

    groups, materials = {}, {}
    image = bpy.data.images.new('Pigment template', width=1, height=1)
    try:
        for i, m in enumerate(doc['meshes']):
            key = m['rough'], m['metal'], m['glow']
            if key not in materials:
                materials[key] = _material(image, doc['look'], *key)
            if m['group'] not in groups:
                groups[m['group']] = collection(m['group'])
            _mesh(m, i, groups[m['group']], materials[key])
    finally:
        bpy.data.images.remove(image)
    if doc['lights']:
        lights = collection('Local lights')
        for i, lamp in enumerate(doc['lights']):
            light = bpy.data.lights.new(f'Point {i+1}', 'POINT')
            light.color = _color(lamp['color'])
            light.energy = lamp['power']
            light.use_custom_distance = True
            light.cutoff_distance = lamp['range']
            obj = bpy.data.objects.new(light.name, light)
            obj.location = _xyz(lamp['at'])
            lights.objects.link(obj)
    if doc['solids']:
        bounds = collection('Collision bounds')
        bounds.hide_render = bounds.hide_viewport = True
        for box in doc['solids']:
            obj = bpy.data.objects.new(box['id'], None)
            obj['solid_id'] = box['id']
            obj.empty_display_type = 'CUBE'
            obj.empty_display_size = 1
            corners = list(zip(_xyz(box['min']), _xyz(box['max'])))
            obj.location = [(a+b)*.5 for a, b in corners]
            obj.scale = [abs(a-b)*.5 for a, b in corners]
            bounds.objects.link(obj)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                area.spaces.active.shading.color_type = 'OBJECT'
                area.spaces.active.region_3d.view_perspective = 'CAMERA'


def export(source, target):
    import bpy
    if not bpy.app.background or bpy.data.filepath or not bpy.app.factory_startup:
        raise RuntimeError('Run in a fresh background process with --factory-startup')
    source, target = Path(source), Path(target).absolute()
    if target.suffix.lower() != '.blend' or os.path.lexists(target):
        raise ValueError('Output must be a new .blend path')
    data = source.read_bytes()
    doc = json.loads(data)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build(bpy.context.scene, doc)
    bpy.context.scene['environment_sha256'] = hashlib.sha256(data).hexdigest()
    # Save in isolation, then publish exclusively. Never create .blend1 or overwrite a file.
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        saved = Path(tmp) / 'environment.blend'
        if 'FINISHED' not in bpy.ops.wm.save_as_mainfile(filepath=str(saved), compress=True, copy=True):
            raise RuntimeError('Blender failed to save')
        with saved.open('rb') as src, target.open('xb') as dst:
            shutil.copyfileobj(src, dst)
    print(f"Saved {target} with {len(doc['meshes'])} editable meshes")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scene')
    parser.add_argument('output')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    export(args.scene, args.output)
