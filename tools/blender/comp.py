"""Scene-linear finishing for full-frame, straight-alpha PNG plates.

The command runs inside optional Blender. Importing the settings validator from
the host Python interpreter does not load Blender.
"""
import math


def settings(look):
    """Accept the grade section of a lighting study, plus optional effects."""
    if not isinstance(look, dict) or look.get('version', 1) != 1:
        raise ValueError('Invalid look version')
    grade = look.get('grade', {})
    fx = look.get('effects', {})
    seed = look.get('seed', 0)
    if not isinstance(grade, dict) or set(grade) - {'transform', 'exposure', 'saturation', 'contrast', 'gamma'}:
        raise ValueError('Unknown grade setting')
    if not isinstance(fx, dict) or set(fx) - {'bloom', 'vignette', 'ca', 'grain'}:
        raise ValueError('Unknown finishing effect')
    if type(seed) is not int or not 0 <= seed < 2**32:
        raise ValueError('Invalid grain seed')
    transform = grade.get('transform', 'Standard')
    if transform not in ('Standard', 'AgX'):
        raise ValueError('Expected Standard or AgX')

    def value(section, name, low, high, default=0):
        v = section.get(name, default)
        if type(v) not in (int, float) or not low <= v <= high or not math.isfinite(v):
            raise ValueError('Invalid look setting ' + name)
        return v

    return dict(transform=transform, seed=seed,
                exposure=value(grade, 'exposure', -10, 10),
                gamma=value(grade, 'gamma', .25, 4, 1),
                contrast=value(grade, 'contrast', 0, 2, 1),
                saturation=value(grade, 'saturation', 0, 2, 1),
                bloom=value(fx, 'bloom', 0, 1), vignette=value(fx, 'vignette', 0, 1),
                grain=value(fx, 'grain', 0, .25), ca=value(fx, 'ca', 0, 4))


def compositor(scene):
    """Create a private graph in a freshly initialized scene."""
    import bpy
    if hasattr(scene, 'compositing_node_group'):
        graph = bpy.data.node_groups.new('Finish', 'CompositorNodeTree')
        scene.compositing_node_group = graph
        graph.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        output = graph.nodes.new('NodeGroupOutput')
    else:
        scene.use_nodes = True
        graph = scene.node_tree
        graph.nodes.clear()
        output = graph.nodes.new('CompositorNodeComposite')
    return graph, output


class Stack:
    """Reuse the graph and its full-resolution gain map across frames."""

    def __init__(self, scene, look):
        import bpy
        import numpy as np

        config = self.config = settings(look)
        w, h = scene.render.resolution_x, scene.render.resolution_y
        scene.view_settings.view_transform = config['transform']
        scene.view_settings.exposure = config['exposure']
        graph, output = compositor(scene)
        link = graph.links.new

        def node(name, label):
            item = graph.nodes.new('CompositorNode' + name)
            item.label = label
            item.location = (200 * len(graph.nodes), 0)
            return item

        self.plate = node('Image', 'Scene plate')
        rgb = self.plate.outputs['Image']
        alpha = self.plate.outputs['Alpha']

        def op(name, label):
            item = node(name, label)
            link(rgb, item.inputs['Image'])
            return item

        # Correct unassociated colors once, and restore the exact original
        # coverage after optical effects, even at subpixel contour edges.
        straight = op('PremulKey', 'Straight color')
        straight.mapping = 'PREMUL_TO_STRAIGHT'
        rgb = straight.outputs[0]
        opaque = op('SetAlpha', 'Coverage bypass')
        opaque.mode = 'REPLACE_ALPHA'
        opaque.inputs['Alpha'].default_value = 1
        rgb = opaque.outputs[0]
        if config['saturation'] != 1:
            grade = op('HueSat', 'Saturation')
            grade.inputs['Saturation'].default_value = config['saturation']
            rgb = grade.outputs['Image']
        if config['contrast'] != 1:
            contrast = op('BrightContrast', 'Contrast')
            contrast.inputs['Contrast'].default_value = (config['contrast'] - 1) * 100
            rgb = contrast.outputs['Image']
        if config['gamma'] != 1:
            curve = op('Gamma', 'Tone curve')
            curve.inputs['Gamma'].default_value = config['gamma']
            rgb = curve.outputs['Image']
        if config['bloom']:
            glow = op('Glare', 'Highlight bloom')
            glow.glare_type = 'FOG_GLOW'
            # Blender 4.5+ exposes glare controls as node sockets.
            if 'Strength' in glow.inputs:
                glow.inputs['Strength'].default_value = config['bloom']
                glow.inputs['Threshold'].default_value = .68
                if 'Size' in glow.inputs:
                    glow.inputs['Size'].default_value = .24
            else:
                glow.threshold = .68
                glow.mix = config['bloom'] - 1
                glow.size = max(6, min(9, round(math.log2(min(w, h) * .15))))
            rgb = glow.outputs['Image']
        if config['ca']:
            lens = op('Lensdist', 'Chromatic separation')
            # The projector moves red and blue by five pixels per unit.
            if 'Projector' in lens.inputs:
                lens.inputs['Projector'].default_value = True
            else:
                lens.use_projector = True
            lens.inputs['Dispersion'].default_value = config['ca'] / 5
            rgb = lens.outputs['Image']
        self.gain = None
        self.initialized = False
        if config['grain'] or config['vignette']:
            self.gain = bpy.data.images.new('Per-frame gain', width=w, height=h, float_buffer=True)
            self.gain.colorspace_settings.name = 'Non-Color'
            self.buffer = np.ones((h, w, 4), np.float32)
            # Radius normalized independently on both axes. Leave the central
            # action in the clear and smoothly darken toward the corners.
            y, x = np.ogrid[:h, :w]
            r2 = ((x+.5)/w-.5)**2 + ((y+.5)/h-.5)**2
            u = np.clip((r2-.045)/.455, 0, 1)
            self.shade = (1 - config['vignette'] * u*u*(3-2*u)).astype(np.float32)
            gain = node('Image', 'Seeded grain and vignette')
            gain.image = self.gain
            gain.location.y = -280
            mix = node('MixRGB', 'Film response')
            mix.blend_type = 'MULTIPLY'
            link(rgb, mix.inputs[1])
            link(gain.outputs['Image'], mix.inputs[2])
            mix.inputs[0].default_value = 1
            rgb = mix.outputs[0]
        restore = op('SetAlpha', 'Original coverage')
        restore.mode = 'APPLY'
        link(alpha, restore.inputs['Alpha'])
        self.finished = restore.outputs['Image']
        link(self.finished, output.inputs[0])
        output.location = (200 * (len(graph.nodes)+1), 0)

    def frame(self, image, index):
        import numpy as np
        self.plate.image = image
        if self.gain is not None and (self.config['grain'] or not self.initialized):
            rng = np.random.default_rng([self.config['seed'], index])
            gain = self.shade
            if self.config['grain']:
                noise = rng.standard_normal(gain.shape, dtype=np.float32)
                gain = gain * (1 + np.clip(noise, -3, 3) * self.config['grain'])
            self.buffer[:, :, :3] = gain[:, :, None]
            self.gain.pixels.foreach_set(self.buffer.ravel())
            self.gain.update()
            self.initialized = True

    def archive(self, folder):
        """Preserve both source and final composite before the display transform."""
        graph = self.plate.id_data
        node = graph.nodes.new('CompositorNodeOutputFile')
        node.label = 'Linear master'
        node.location = (200 * len(graph.nodes), -360)
        node.format.file_format = 'OPEN_EXR_MULTILAYER'
        node.format.color_depth = '16'
        node.format.exr_codec = 'ZIP'
        if hasattr(node, 'layer_slots'):
            node.base_path = str(folder / '######')
            node.layer_slots.clear()
            for name in ('Source', 'Finished'):
                node.layer_slots.new(name)
        else:
            node.directory = str(folder)
            node.file_name = '######'
            node.file_output_items.clear()
            for name in ('Source', 'Finished'):
                node.file_output_items.new('RGBA', name)
        graph.links.new(self.plate.outputs['Image'], node.inputs['Source'])
        graph.links.new(self.finished, node.inputs['Finished'])


def render(source, work, look, fps, archive=True, offset=0):
    import bpy
    import json
    import time
    start = time.perf_counter()
    if not 1 <= fps <= 240 or offset < 0:
        raise ValueError('Expected positive fps and nonnegative frame offset')
    files = sorted(source.glob('*.png'))
    if not files or any(f.name != f'{i:06d}.png' for i, f in enumerate(files)):
        raise ValueError('Expected contiguous frames beginning at 000000.png')
    if work.exists() and any(work.iterdir()):
        raise FileExistsError('Choose a new, empty output directory')
    settings(look)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    output = scene.render
    scene.frame_start = 0
    scene.frame_end = len(files)-1
    output.fps = fps
    output.resolution_percentage = 100
    output.image_settings.file_format = 'PNG'
    output.image_settings.color_mode = 'RGBA'
    output.image_settings.color_depth = '16'
    output.image_settings.compression = 10
    output.dither_intensity = 0
    output.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 1
    scene.cycles.use_denoising = False
    output.film_transparent = True
    # Compositor-only renders read from the input plate. There is no 3D pass.
    png, exr = work/'png', work/'exr'
    png.mkdir(parents=True)
    if archive:
        exr.mkdir()
    frames = []
    for i, file in enumerate(files):
        then = time.perf_counter()
        scene.frame_set(i)
        image = bpy.data.images.load(str(file), check_existing=False)
        image.alpha_mode = 'STRAIGHT'
        if i == 0:
            width, height = image.size
            if min(width, height) < 4:
                raise ValueError('Invalid frame size')
            output.resolution_x, output.resolution_y = width, height
            stack = Stack(scene, look)
            if archive:
                stack.archive(exr)
        if tuple(image.size) != (width, height):
            raise ValueError('Frame size changed at ' + file.name)
        try:
            stack.frame(image, offset+i)
            output.filepath = str(png / file.name)
            bpy.ops.render.render(write_still=True)
            if not (png / file.name).is_file() or archive and not (exr / (file.stem+'.exr')).is_file():
                raise RuntimeError('Missing compositor output at ' + file.name)
        finally:
            stack.plate.image = None
            bpy.data.images.remove(image)
        frames.append(dict(frame=i, seconds=time.perf_counter()-then))
    report = dict(frames=frames, fps=fps, width=width, height=height, offset=offset,
                  version=bpy.app.version_string, look=stack.config, exr=archive,
                  seconds=time.perf_counter()-start)
    (work/'blender.json').write_text(json.dumps(report, indent=2), encoding='utf8')


def main():
    from pathlib import Path
    import argparse
    import json
    import sys
    parser = argparse.ArgumentParser()
    parser.add_argument('source', type=Path)
    parser.add_argument('work', type=Path)
    parser.add_argument('--look', type=Path)
    parser.add_argument('--fps', type=int, default=30)
    parser.add_argument('--offset', type=int, default=0)
    parser.add_argument('--no-exr', action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    look = json.loads(args.look.read_text(encoding='utf8')) if args.look else {}
    render(args.source.resolve(), args.work.resolve(), look, args.fps, not args.no_exr, args.offset)


if __name__ == '__main__':
    main()
