"""Camera-aligned relief for a straight-alpha plate. Run inside Blender 4.3+."""
from pathlib import Path

import bpy
import numpy as np


def _paint(image, diffuse_gain, emission):
    material = bpy.data.materials.new("Relief paint")
    material.use_nodes = True
    tree = material.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    tex.extension = 'CLIP'
    tex.location = (-650, 200)
    gain = tree.nodes.new('ShaderNodeVectorMath')
    gain.operation = 'SCALE'
    gain.name = "Diffuse gain"
    gain.location = (-340, 260)
    gain.inputs['Scale'].default_value = diffuse_gain
    tree.links.new(tex.outputs['Color'], gain.inputs[0])
    tree.links.new(gain.outputs['Vector'], bsdf.inputs['Base Color'])
    tree.links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
    tree.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])
    bsdf.inputs['Emission Strength'].default_value = emission
    bsdf.inputs['Roughness'].default_value = .94
    bsdf.inputs['Specular IOR Level'].default_value = .08
    return material


def add_relief(scene, png, height_npy, floor_y=0, step=5, *, diffuse_gain=.75, emission=.18):
    """Place a plate over the plane at world Y=floor_y along the camera axis.

    The height map is a top-first H x W array in Blender units toward the
    camera. The base plane faces the camera. Supply a perspective camera
    aimed toward +Y or -Y. Rebuild after changing camera or framing.
    """
    if not isinstance(step, int) or step < 1:
        raise ValueError('Expected positive integer grid spacing')
    camera = scene.camera
    if camera is None or camera.data.type != 'PERSP':
        raise ValueError('A perspective camera is required')
    bpy.context.view_layer.update()
    world = camera.matrix_world.normalized()
    if abs(world[1][2]) < 1e-6:
        raise ValueError('Camera axis must cross the specified Y plane')
    base = (world[1][3] - floor_y) / world[1][2]
    depth = np.load(Path(height_npy), allow_pickle=False)
    if (depth.ndim != 2 or not depth.size or depth.dtype.kind != 'f'
            or not np.isfinite(depth).all() or depth.min() < 0
            or depth.max() >= base - camera.data.clip_start):
        raise ValueError('Invalid depth values or plate behind the camera')
    h, w = depth.shape
    r = scene.render
    if w * r.resolution_y != h * r.resolution_x:
        raise ValueError('Plate and output aspect ratios differ')
    image = bpy.data.images.load(str(Path(png).resolve()), check_existing=False)
    if tuple(image.size) != (w, h) or image.channels != 4:
        bpy.data.images.remove(image)
        raise ValueError('Expected matching four-channel image and depth dimensions')
    image.alpha_mode = 'STRAIGHT'
    image.colorspace_settings.name = 'sRGB'
    rgba = np.empty((h, w, 4), dtype=np.float32)
    image.pixels.foreach_get(rgba.ravel())
    # Drop fully empty tiles but pad one cell to preserve filtered edges.
    mask = rgba[::-1, :, 3] > 0
    if not mask.any():
        bpy.data.images.remove(image)
        raise ValueError('No visible plate pixels')
    del rgba
    ys, xs = np.arange(0, h, step), np.arange(0, w, step)
    tiles = np.logical_or.reduceat(np.logical_or.reduceat(mask, ys, axis=0), xs, axis=1)
    padded = np.pad(tiles, 1)
    keep = np.lib.stride_tricks.sliding_window_view(padded, (3, 3)).any(axis=(2, 3))
    row, col = np.nonzero(keep)
    stride = len(xs) + 1
    corners = (row * stride + col)[:, None] + [0, stride, stride + 1, 1]
    ids, loops = np.unique(corners.ravel(), return_inverse=True)
    y, x = np.divmod(ids, stride)
    u, v = np.minimum(x * step, w) / w, 1 - np.minimum(y * step, h) / h
    d = base - depth[np.minimum(y * step, h - 1), np.minimum(x * step, w - 1)]
    frame = np.array([tuple(v) for v in camera.data.view_frame(scene=scene)])
    rays = frame[:, :2] / -frame[:, 2:3]
    uv = np.column_stack((u, v))
    xy = rays.min(axis=0) + uv * np.ptp(rays, axis=0)
    coords = np.column_stack((xy * d[:, None], -d)).astype(np.float32)

    mesh = bpy.data.meshes.new("Projected relief")
    mesh.vertices.add(len(ids))
    mesh.vertices.foreach_set("co", coords.ravel())
    mesh.loops.add(len(loops))
    mesh.loops.foreach_set("vertex_index", loops.astype(np.int32))
    mesh.polygons.add(len(row))
    mesh.polygons.foreach_set("loop_start", np.arange(0, len(loops), 4, dtype=np.int32))
    mesh.polygons.foreach_set("use_smooth", np.ones(len(row), dtype=bool))
    mesh.update(calc_edges=True)
    layer = mesh.uv_layers.new(name='Plate UV')
    layer.data.foreach_set("uv", uv[loops].astype(np.float32).ravel())
    mesh.materials.append(_paint(image, diffuse_gain, emission))
    obj = bpy.data.objects.new("Projected relief", mesh)
    scene.collection.objects.link(obj)
    obj.matrix_world = world
    return obj
