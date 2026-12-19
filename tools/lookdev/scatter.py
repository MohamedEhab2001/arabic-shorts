"""Optional Blender 4.3+ geometry nodes for ground props and camera-projected plates."""
import math


def scatter(area, prototypes, *, seed=1, spacing=.65, density=12.):
    """Instance upright, unscaled meshes on a level, open, unit-scale permitted area.

    Holes represent exclusions. Prototype origins sit on the ground. Spacing is a
    centre distance in metres. Rebuild the group after changing prototype bounds.
    The modifier replaces its input mesh with instances, so use a separate emitter.
    """
    import bpy
    if type(seed) is not int or not 0 <= seed <= 2147483647:
        raise ValueError('Expected a nonnegative 32-bit signed seed')
    if not all(math.isfinite(x) and x > 0 for x in (spacing, density)):
        raise ValueError('Expected positive spacing and density')
    if (area.type != 'MESH' or not area.data.polygons or area.modifiers
            or any(abs(s - 1) > 1e-5 for s in area.matrix_world.to_scale())
            or area.matrix_world[2][2] < .999999
            or any(abs(v.co.z - area.data.vertices[0].co.z) > 1e-5 for v in area.data.vertices)):
        raise ValueError('Use an unmodified level emitter with applied scale')
    items = list(prototypes.objects)
    if not items or prototypes.children or any(
        p == area or p.type != 'MESH' or not p.data.polygons or p.modifiers
        or any(abs(s - 1) > 1e-5 for s in p.scale)
        or abs(min(v.co.z for v in p.data.vertices)) > 1e-5 for p in items
    ):
        raise ValueError('Use a separate flat collection of applied meshes with base at local Z=0')
    radius = max(math.hypot(v.co.x, v.co.y) for p in items for v in p.data.vertices)
    if radius <= 0:
        raise ValueError('Empty footprint')
    tree = bpy.data.node_groups.new('GN_Scatter', 'GeometryNodeTree')
    tree.is_modifier = True
    for mode in ('INPUT', 'OUTPUT'):
        tree.interface.new_socket(name='Geometry', in_out=mode, socket_type='NodeSocketGeometry')
    for name, kind, value, minimum in (
        ('Seed', 'Int', seed, 0), ('Spacing', 'Float', max(spacing, 2*radius), 2*radius),
        ('Density', 'Float', density, 0.)):
        socket = tree.interface.new_socket(name=name, in_out='INPUT', socket_type='NodeSocket'+kind)
        socket.min_value = minimum
        socket.default_value = value

    def node(kind, x, y, **props):
        n = tree.nodes.new(kind)
        n.location = x, y
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(src, out, dst, slot):
        tree.links.new(src.outputs[out], dst.inputs[slot])

    source = node('NodeGroupInput', -1180, 250)
    output = node('NodeGroupOutput', 860, 300)
    floor = node('ShaderNodeMath', -940, 30, operation='MAXIMUM', label='Minimum safe diameter')
    link(source, 'Spacing', floor, 0)
    floor.inputs[1].default_value = 2*radius
    sample = node('GeometryNodeDistributePointsOnFaces', -640, 320, distribute_method='POISSON')
    link(source, 'Geometry', sample, 'Mesh')
    link(source, 'Seed', sample, 'Seed')
    link(source, 'Density', sample, 'Density Max')
    link(floor, 0, sample, 'Distance Min')
    # Edges with one incident face include the borders of holes and disjoint islands.
    edges = node('GeometryNodeInputMeshEdgeNeighbors', -1180, -360)
    boundary = node('ShaderNodeMath', -930, -360, operation='LESS_THAN')
    link(edges, 'Face Count', boundary, 0)
    boundary.inputs[1].default_value = 2
    separate = node('GeometryNodeSeparateGeometry', -700, -300, domain='EDGE')
    link(source, 'Geometry', separate, 'Geometry')
    link(boundary, 0, separate, 'Selection')
    dist = node('GeometryNodeProximity', -470, -280, target_element='EDGES')
    link(separate, 'Selection', dist, 'Geometry')
    trim = node('ShaderNodeMath', -270, -200, operation='LESS_THAN', label='Keep footprints inside')
    trim.inputs[1].default_value = radius
    link(dist, 'Distance', trim, 0)
    keep = node('GeometryNodeDeleteGeometry', -30, 300, domain='POINT')
    link(sample, 'Points', keep, 'Geometry')
    link(trim, 0, keep, 'Selection')
    collection = node('GeometryNodeCollectionInfo', 160, 70)
    collection.inputs['Collection'].default_value = prototypes
    collection.inputs['Separate Children'].default_value = True
    collection.inputs['Reset Children'].default_value = True
    instances = node('GeometryNodeInstanceOnPoints', 600, 300)
    instances.inputs['Pick Instance'].default_value = True
    link(keep, 'Geometry', instances, 'Points')
    link(collection, 'Instances', instances, 'Instance')
    for kind, limit, y in [('INT', len(items)-1, -240), ('FLOAT', math.tau, -560)]:
        random = node('FunctionNodeRandomValue', 100, y, data_type=kind)
        next(s for s in random.inputs if s.enabled and s.name == 'Max').default_value = limit
        link(source, 'Seed', random, 'Seed')
        value = next(s for s in random.outputs if s.enabled)
        if kind == 'INT':
            tree.links.new(value, instances.inputs['Instance Index'])
        else:
            angle = node('ShaderNodeCombineXYZ', 350, y)
            tree.links.new(value, angle.inputs['Z'])
            link(angle, 'Vector', instances, 'Rotation')
    link(instances, 'Instances', output, 'Geometry')
    modifier = area.modifiers.new('GN_Scatter', 'NODES')
    modifier.node_group = tree
    return modifier


def project_uv(scene, obj, camera=None):
    """Bake a named camera UV layer on a local mesh at the current pose.

    Rerun after moving the projector. Subdivide large oblique faces for fidelity.
    The coordinates outside the frame remain unclamped for texture clipping.
    """
    from bpy_extras.object_utils import world_to_camera_view
    camera = camera or scene.camera
    if not camera or camera.type != 'CAMERA' or camera.data.type not in ('PERSP', 'ORTHO'):
        raise ValueError('Expected a perspective or orthographic camera')
    if obj.type != 'MESH' or not obj.data.polygons or obj.data.users > 1:
        raise ValueError('Expected a single-user mesh')
    points = [world_to_camera_view(scene, camera, obj.matrix_world @ v.co)
              for v in obj.data.vertices]
    if any(p.z <= 0 for p in points):
        raise ValueError('Geometry must be in front of the projector')
    layers = obj.data.uv_layers
    uv = layers.get('Camera projection') or layers.new(name='Camera projection')
    for loop in obj.data.loops:
        uv.data[loop.index].uv = points[loop.vertex_index].xy
    return uv


def project_texture(scene, obj, image, camera=None):
    """Use the baked UV layer for an unlit plate. Replaces the mesh's material slots."""
    import bpy
    if not image or not all(image.size):
        raise ValueError('Missing image')
    uv = project_uv(scene, obj, camera)
    mat = bpy.data.materials.new('Projected plate')
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    coords = tree.nodes.new('ShaderNodeUVMap')
    coords.uv_map = uv.name
    tex = tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    tex.extension = 'CLIP'
    shader = tree.nodes.new('ShaderNodeEmission')
    alpha = tree.nodes.new('ShaderNodeBsdfTransparent')
    mix = tree.nodes.new('ShaderNodeMixShader')
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    for i, n in enumerate((coords, tex, shader, mix, out)):
        n.location = (i*310-860, 0)
    alpha.location = (-240, -210)
    tree.links.new(coords.outputs['UV'], tex.inputs['Vector'])
    tree.links.new(tex.outputs['Color'], shader.inputs['Color'])
    tree.links.new(tex.outputs['Alpha'], mix.inputs[0])
    tree.links.new(alpha.outputs[0], mix.inputs[1])
    tree.links.new(shader.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], out.inputs['Surface'])
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return mat


def backdrop(scene, image, depth, camera=None):
    """Create a camera-sized projected background at a positive optical depth."""
    import bpy
    from mathutils import Vector
    camera = camera or scene.camera
    if (not camera or camera.type != 'CAMERA' or camera.data.type not in ('ORTHO', 'PERSP')
            or not camera.data.clip_start < depth < camera.data.clip_end):
        raise ValueError('Use a camera and depth within its clipping range')
    if not image or not all(image.size):
        raise ValueError('Missing image')
    frame = camera.data.view_frame(scene=scene)
    mesh = bpy.data.meshes.new('Projected backdrop')
    mesh.from_pydata([v*(-depth/v.z) if camera.data.type == 'PERSP'
                      else Vector((v.x, v.y, -depth)) for v in frame], [], [(0, 1, 2, 3)])
    obj = bpy.data.objects.new(mesh.name, mesh)
    scene.collection.objects.link(obj)
    obj.matrix_world = camera.matrix_world.normalized()
    project_texture(scene, obj, image, camera)
    obj.visible_shadow = obj.visible_diffuse = obj.visible_glossy = False
    return obj
