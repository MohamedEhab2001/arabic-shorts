"""Blender 4.3+ background pass for camera-aligned, illustrated subjects.

Run with --factory-startup --disable-autoexec. Inputs are a validated manifest,
the absolute timeline and straight RGBA foregrounds at delivery resolution.
"""
import json
import math
import shutil
import sys
import time
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from binding import Binding, sculpt


def stage(shot):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = round(shot['fps'] * shot['duration'])
    render = scene.render
    render.resolution_x, render.resolution_y = int(shot['width']), int(shot['height'])
    render.fps = int(shot['fps'])
    render.resolution_percentage = 100
    render.engine = 'CYCLES'
    render.film_transparent = True
    render.use_persistent_data = True
    render.image_settings.file_format = 'PNG'
    render.image_settings.color_mode = 'RGBA'
    render.image_settings.color_depth = '8'
    render.image_settings.compression = 12
    render.dither_intensity = 0
    scene.cycles.device = 'CPU'
    scene.cycles.use_denoising = False
    scene.cycles.samples = 1
    scene.cycles.max_bounces = 0
    # A single primary ray sees deterministic normal-based emission.
    render.filter_size = .01
    scene.view_settings.view_transform = 'Standard'
    cam = bpy.data.cameras.new('Plate')
    cam.type = 'ORTHO'
    cam.ortho_scale = max(render.resolution_x, render.resolution_y) / 100
    scene.camera = bpy.data.objects.new('Camera', cam)
    scene.collection.objects.link(scene.camera)
    scene.camera.location.z = 10
    return scene


def paint(scene, lights):
    # Angle is the direction of travel in screen coordinates, clockwise from right.
    angle = math.radians(lights.get('angle', 47))
    key, rim, fill = (max(0, lights.get(k, 1)) for k in ('key', 'rim', 'fill'))
    mat = bpy.data.materials.new('Illustrated relief')
    mat.use_nodes = True
    graph = mat.node_tree
    graph.nodes.clear()

    def op(code, a, b):
        node = graph.nodes.new('ShaderNodeVectorMath')
        node.operation = code
        for i, item in enumerate((a,b)):
            socket = node.inputs['Scale'] if i and code == 'SCALE' else node.inputs[i]
            if isinstance(item, bpy.types.NodeSocket):
                graph.links.new(item, socket)
            else:
                socket.default_value = item
        return node.outputs['Value' if code == 'DOT_PRODUCT' else 'Vector']

    tex = graph.nodes.new('ShaderNodeTexImage')
    tex.interpolation = 'Closest'
    normal = graph.nodes.new('ShaderNodeNewGeometry').outputs['Normal']
    if 'illustration' in lights:
        # Key, ambient and rim have already been applied in the actor's
        # moving tangent frame. Only attenuate steep relief facets here.
        facing = op('DOT_PRODUCT', normal, (0, 0, 1))
        gain = op('ADD', (.82, .82, .82), op('SCALE', (.18, .18, .18), facing))
        color = op('MULTIPLY', tex.outputs['Color'], gain)
    else:
        sun = op('DOT_PRODUCT', normal, (-.85*math.cos(angle), .85*math.sin(angle), .53))
        positive = graph.nodes.new('ShaderNodeMath')
        positive.operation = 'MAXIMUM'
        positive.inputs[1].default_value = 0
        graph.links.new(sun, positive.inputs[0])
        facing = positive.outputs[0]
        highlight = graph.nodes.new('ShaderNodeMath')
        highlight.operation = 'POWER'
        highlight.inputs[1].default_value = 10
        graph.links.new(facing, highlight.inputs[0])
        tint = op('SCALE', (.97*key, .75*key, .53*key), facing)
        gain = op('ADD', (.53*fill, .56*fill, .64*fill), tint)
        edge = op('SCALE', (.69*rim, .36*rim, .10*rim), highlight.outputs[0])
        color = op('ADD', op('MULTIPLY', tex.outputs['Color'], gain), edge)
    em = graph.nodes.new('ShaderNodeEmission')
    graph.links.new(color, em.inputs['Color'])
    out = graph.nodes.new('ShaderNodeOutputMaterial')
    graph.links.new(em.outputs[0], out.inputs['Surface'])
    # Preserve the source's antialiased edges rather than sampling transparency
    # stochastically. This also keeps tiny fingers visible at review resolution.
    scene.use_nodes = True
    comp = scene.node_tree
    comp.nodes.clear()
    plate = comp.nodes.new('CompositorNodeImage')
    layers = comp.nodes.new('CompositorNodeRLayers')
    alpha = comp.nodes.new('CompositorNodeSetAlpha')
    alpha.mode = 'APPLY'
    comp.links.new(layers.outputs['Image'], alpha.inputs['Image'])
    comp.links.new(plate.outputs['Alpha'], alpha.inputs['Alpha'])
    comp.links.new(alpha.outputs[0], comp.nodes.new('CompositorNodeComposite').inputs[0])
    return mat, tex, plate


def relief(scene, mat, w, h):
    # Fixed topology. Vertex heights change at each frame; UVs stay registered
    # because the camera is orthographic and displacement is parallel to Z.
    step = max(2, round(max(w,h)/188))
    xs, ys = np.arange(0, w, step), np.arange(0, h, step)
    x,y = np.meshgrid(np.append(xs, w), np.append(ys, h))
    coords = np.column_stack(((x.ravel()-w/2)/100, (y.ravel()-h/2)/100,
                              np.zeros(x.size))).astype(np.float32)
    uv = np.column_stack((x.ravel()/w, y.ravel()/h))
    ids = np.arange(x.size).reshape(x.shape)[:-1,:-1].reshape(-1,1)
    loops = (ids + [0,1,len(xs)+2,len(xs)+1]).astype(np.int32).ravel()
    mesh = bpy.data.meshes.new('Animated relief')
    mesh.vertices.add(len(coords))
    mesh.vertices.foreach_set('co', coords.ravel())
    mesh.loops.add(len(loops))
    mesh.loops.foreach_set('vertex_index', loops)
    mesh.polygons.add(len(ids))
    mesh.polygons.foreach_set('loop_start', np.arange(0, len(loops), 4, dtype=np.int32))
    mesh.polygons.foreach_set('use_smooth', np.ones(len(ids), dtype=bool))
    mesh.update(calc_edges=True)
    mesh.uv_layers.new(name='Plate').data.foreach_set('uv', uv[loops].astype(np.float32).ravel())
    mesh.materials.append(mat)
    scene.collection.objects.link(bpy.data.objects.new('Subject', mesh))
    pixels = np.empty((h,w,4), dtype=np.float32)

    def shape(image, guides):
        image.pixels.foreach_get(pixels.ravel())
        if not pixels[:,:,3].any():
            return False
        # Pool opacity and local value to suggest volume, then soften corners.
        a = pixels[:,:,3] * (.87 + .13*pixels[:,:,1])
        cells = np.add.reduceat(np.add.reduceat(a, ys, axis=0), xs, axis=1)
        cells /= np.diff(x[0]) * np.diff(y[:,0])[:,None]
        padded = np.pad(cells, 1)
        depth = (padded[:-1,:-1]+padded[1:,:-1]+padded[:-1,1:]+padded[1:,1:])*.25
        for _ in range(5):
            q = np.pad(depth, 1)
            depth = (4*depth+q[1:-1,:-2]+q[1:-1,2:]+q[2:,1:-1]+q[:-2,1:-1])*.125
        sculpt(depth, x[0], y[:,0], guides)
        coords[:,2] = depth.ravel() * step * .032
        mesh.vertices.foreach_set('co', coords.ravel())
        mesh.update()
        return True

    return shape


def run(source, work):
    shot = json.loads(source.read_text(encoding='utf8'))
    scene = stage(shot)
    w, h = scene.render.resolution_x, scene.render.resolution_y
    mat, tex, plate = paint(scene, shot.get('lights', {}))
    rig = Binding(scene, shot)
    shape = relief(scene, mat, w, h)
    folder = work / 'lit'
    folder.mkdir(exist_ok=True)
    start = time.monotonic()
    rendered = empty = 0
    with (work/'timeline.jsonl').open(encoding='utf8') as lines:
        for i, line in enumerate(lines):
            row = json.loads(line)
            if row['frame'] != i or i >= scene.frame_end:
                raise ValueError('Expected contiguous frame indices starting at 0')
            scene.frame_set(i+1)
            guides = rig.sample(row)
            name = f'{i:06d}.png'
            src, dst = work / 'subject' / name, folder / name
            image = bpy.data.images.load(str(src), check_existing=False)
            try:
                if tuple(image.size) != (w, h) or image.channels != 4:
                    raise ValueError(f'Expected {w}x{h} RGBA in {name}')
                image.alpha_mode = 'STRAIGHT'
                if not shape(image, guides):
                    shutil.copyfile(src, dst)
                    empty += 1
                    continue
                tex.image = plate.image = image
                scene.render.filepath = str(dst)
                bpy.ops.render.render(write_still=True)
                rendered += 1
            finally:
                tex.image = plate.image = None
                bpy.data.images.remove(image)
    if rendered + empty != scene.frame_end:
        raise ValueError('Incomplete timeline')
    report = dict(peak_controls=rig.peak, version=bpy.app.version_string, engine=scene.render.engine,
                  device=scene.cycles.device, samples=scene.cycles.samples,
                  rendered=rendered, empty=empty, seconds=time.monotonic()-start)
    (work/'blender.json').write_text(json.dumps(report), encoding='utf8')


if __name__ == '__main__':
    run(*(Path(arg).resolve() for arg in sys.argv[sys.argv.index('--')+1:]))
