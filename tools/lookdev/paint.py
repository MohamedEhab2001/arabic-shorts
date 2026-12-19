"""Optional Cycles look for UV-painted geometry and straight-alpha artwork."""
import json
import math
from pathlib import Path

DAYLIGHT = Path(__file__).resolve().parents[2] / 'sdk/lighting/daylight.json'


def _look(preset):
    looks = json.loads(DAYLIGHT.read_text(encoding='utf8'))
    if preset not in looks:
        raise ValueError(f'Unknown daylight preset {preset!r}')
    return looks[preset]


def _linear(rgb):
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb)


def _direction(p):
    az, el = map(math.radians, (p['azimuth'], p['elevation']))
    return math.sin(az)*math.cos(el), -math.cos(az)*math.cos(el), math.sin(el)


def setup_studio(scene, preset='morning', *, replace=True):
    """Apply a directional key with shadow rays and sky fill to a working scene.

    World axes are X right, Z up, camera looking along +Y. Existing lamps are
    hidden only from rendering when replace is true. The caller owns saving.
    """
    import bpy
    from mathutils import Vector
    p = _look(preset)
    lamp = next((o for o in scene.objects if o.type == 'LIGHT' and o.get('paint_key')), None)
    if lamp is None:
        lamp = bpy.data.objects.new('Daylight', bpy.data.lights.new('Daylight', 'SUN'))
        scene.collection.objects.link(lamp)
        lamp['paint_key'] = True
    if replace:
        for obj in scene.objects:
            if obj.type == 'LIGHT':
                obj.hide_render = obj != lamp
    lamp.data.energy = p['sunEnergy']
    lamp.data.angle = math.radians(p['sunAngle'])
    lamp.data.color = _linear(p['color'])
    lamp.data.use_shadow = True
    lamp.rotation_euler = (-Vector(_direction(p))).to_track_quat('-Z', 'Y').to_euler()
    if not scene.world or not scene.world.get('paint_sky'):
        scene.world = bpy.data.worlds.new('Daylight sky')
        scene.world['paint_sky'] = True
        scene.world.use_nodes = True
    bg = next(n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (*_linear(p['shadow']), 1)
    bg.inputs['Strength'].default_value = p['fill'] * .62
    return lamp


def material(image, preset='morning', *, cutout=False, grain=.16, contact=.095):
    """Return a new material without modifying the source image.

    A cutout uses directional opacity samples for the inner silhouette highlight.
    Ordinary meshes use facing and light direction. Contact distance is in world
    units. Both paths preserve the original alpha for camera and shadow rays.
    """
    import bpy
    if not image or not all(math.isfinite(n) and n >= 0 for n in (grain, contact)) or grain > 1:
        raise ValueError('Expected an image, grain in [0, 1] and nonnegative contact distance')
    p = _look(preset)
    mat = bpy.data.materials.new('Paint · ' + preset)
    mat.use_nodes = True
    mat.cycles.emission_sampling = 'NONE'
    tree = mat.node_tree
    tree.nodes.clear()

    def node(kind, x, y, label, **props):
        n = tree.nodes.new('ShaderNode' + kind)
        n.location = (x, y)
        n.label = label
        for key, value in props.items():
            setattr(n, key, value)
        return n

    def feed(n, slot, value):
        if isinstance(value, bpy.types.NodeSocket):
            tree.links.new(value, n.inputs[slot])
        else:
            n.inputs[slot].default_value = value

    def combine(op, a, b, x, y, label, vector=False):
        n = node('VectorMath' if vector else 'Math', x, y, label, operation=op)
        feed(n, 0, a)
        feed(n, 'Scale' if op == 'SCALE' else 1, b)
        return n.outputs['Value' if op == 'DOT_PRODUCT' else 0]

    uv = node('TexCoord', -1480, 380, 'Surface coordinates').outputs['UV']
    tex = node('TexImage', -840, 760, 'Original pigment', image=image, extension='CLIP' if cutout else 'REPEAT')
    feed(tex, 'Vector', uv)
    stretched = combine('MULTIPLY', uv, (1, 5, 1), -1240, 340, 'Brush direction', True)
    stroke = node('TexNoise', -1020, 330, 'Pigment grain')
    feed(stroke, 'Vector', stretched)
    feed(stroke, 'Scale', 61)
    feed(stroke, 'Detail', 3)
    noise = combine('MULTIPLY', stroke.outputs['Fac'], 2*grain, -780, 310, 'Grain amount')
    tone = combine('ADD', noise, 1-grain, -560, 310, 'Neutral midpoint')
    ao = node('AmbientOcclusion', -760, 50, 'Contact shade', samples=3)
    feed(ao, 'Distance', contact)
    occlusion = combine('MULTIPLY', ao.outputs['AO'], .42, -540, 50, 'Contact strength')
    ambient = combine('ADD', occlusion, .58, -320, 50, 'Retain dark pigment')
    weight = combine('MULTIPLY', tone, ambient, -100, 300, 'Shaded brush')
    pigment = combine('SCALE', tex.outputs['Color'], weight, 100, 640, 'Paint', True)

    sun = _direction(p)
    if cutout:
        # Two widths soften the transition without expanding the silhouette.
        contacts = []
        for i, width in enumerate((.0025, .0075)):
            y = -220 - 410*i
            shift = (width*sun[0]*image.size[1]/image.size[0], width*sun[2], 0)
            offset = combine('ADD', uv, shift, -1230, y, 'Toward sun', True)
            tap = node('TexImage', -960, y, 'Cutout boundary', image=image, extension='CLIP')
            feed(tap, 'Vector', offset)
            contacts.append(tap.outputs['Alpha'])
        opacity = combine('ADD', *contacts, -540, -250, 'Adjacent opacity')
        edge = combine('SUBTRACT', 2, opacity, -320, -250, 'Directional edge')
    else:
        normal = node('NewGeometry', -1240, -260, 'Surface').outputs['Normal']
        incidence = combine('DOT_PRODUCT', normal, sun, -940, -250, 'Key direction', True)
        facing = combine('MAXIMUM', incidence, 0, -700, -250, 'Sunward surfaces')
        fresnel = node('Fresnel', -700, -450, 'Grazing light')
        edge = combine('MULTIPLY', fresnel.outputs[0], facing, -440, -280, 'Lit contours')
    strength = combine('MULTIPLY', edge, p['rim']*(.8 if cutout else 3), -75, -210, 'Rim')
    rim = combine('SCALE', _linear(p['rimColor']), strength, 120, -150, 'Rim tint', True)
    fill = combine('SCALE', pigment, .52*p['fill'], 320, 350, 'Painted fill', True)
    detail = combine('ADD', fill, rim, 530, 200, 'Retain ink', True)
    bsdf = node('BsdfPrincipled', 740, 660, 'Shadow receiving surface')
    feed(bsdf, 'Base Color', pigment)
    feed(bsdf, 'Roughness', .9)
    feed(bsdf, 'Specular IOR Level', .025)
    feed(bsdf, 'Alpha', tex.outputs['Alpha'])
    feed(bsdf, 'Emission Color', detail)
    feed(bsdf, 'Emission Strength', 1)
    output = node('OutputMaterial', 1060, 660, 'Final surface')
    feed(output, 'Surface', bsdf.outputs['BSDF'])
    return mat
