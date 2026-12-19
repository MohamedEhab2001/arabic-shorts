"""blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tests/blender_scatter.py"""
import itertools
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.lookdev import paint, scatter

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.render.resolution_percentage = 100
scene.cycles.use_denoising = False
scene.cycles.samples = 32
scene.view_settings.view_transform = 'Standard'
paint.setup_studio(scene)
cam = bpy.data.objects.new('Projector', bpy.data.cameras.new('Projector'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (0, -6.5, 1.58)
cam.rotation_euler = (Vector((0, 1.2, 1.36))-cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.sensor_fit = 'VERTICAL'
cam.data.lens = cam.data.sensor_height / (2*math.tan(math.radians(17)))
bpy.context.view_layer.update()


def mesh(name, verts, faces, collection):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    return obj


def lathe(name, rgb, profile, sides):
    verts = [(r*math.cos(i*math.tau/sides), r*math.sin(i*math.tau/sides), z)
             for r, z in profile for i in range(sides)]
    faces = [(j+i, j+(i+1)%sides, j+(i+1)%sides+sides, j+i+sides)
             for j in range(0, len(verts)-sides, sides) for i in range(sides)]
    faces.extend([tuple(reversed(range(sides))),tuple(range(len(verts)-sides, len(verts)))])
    obj = mesh(name, verts, faces, props)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*paint._linear(rgb),1)
    obj.data.materials.append(mat)


props = bpy.data.collections.new('Prop library')
scene.collection.children.link(props)
props.hide_viewport = props.hide_render = True
lathe('Jar', (.82,.32,.14), [(.10,0),(.17,.13),(.18,.29),(.10,.41),(.09,.45),(.12,.46),
                            (.12,.49),(.08,.49),(.08,.45),(.12,.32),(.11,.11)], 24)
lathe('Sack', (.88,.65,.34), [(.15,0),(.18,.10),(.15,.27),(.04,.37),(.04,.40),(.08,.46)], 13)
lathe('Debris', (.37,.23,.13), [(.12,0),(.08,.06),(.03,.09)], 5)
# Two islands leave a navigation lane between the prop clusters.
quads = [(-2.30,-.65),(.65,2.30)]
area = mesh('Permitted area', [(x,y,0) for a,b in quads for x,y in
             ((a,-1.72),(b,-1.72),(b,.2),(a,.2))], [(0,1,2,3),(4,5,6,7)], scene.collection)
modifier = scatter.scatter(area, props, seed=38, spacing=.72, density=22)
seed = next(i.identifier for i in modifier.node_group.interface.items_tree if i.name=='Seed')


def positions(value):
    modifier[seed] = value
    area.update_tag()
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    return sorted((tuple(i.matrix_world.translation), i.object.original.name)
                  for i in graph.object_instances if i.is_instance and i.parent.original == area)


a = positions(38)
assert len(a) >= 3, a
assert a != positions(31) and a == positions(38)
assert all(math.dist(i[0],j[0]) >= .71999 for i,j in itertools.combinations(a,2))
assert all(.82999 <= abs(x) <= 2.12001 and -1.54001 <= y <= .02001 for (x,y,z),name in a)
assert {n for xyz,n in a} == {'Jar','Sack','Debris'}
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if args:
    plate = bpy.data.images.load(str(Path(args[0]).resolve()))
    plate.pack()
else:
    plate = bpy.data.images.new('UV test', width=64, height=36)
plane = scatter.backdrop(scene, plate, 25)
uv = plane.data.uv_layers['Camera projection']
corners = sorted((round(v.uv.x,5),round(v.uv.y,5)) for v in uv.data)
assert corners == [(0,0),(0,1),(1,0),(1,1)], corners
# Verify mapping of individual corners, not just the projective extent.
for v, loop in zip(plane.data.vertices,uv.data):
    assert (loop.uv.x>.5) == (v.co.x>0) and (loop.uv.y>.5) == (v.co.y>0)
test = mesh('Triangle', [(-1,0,1),(1,.3,1),(0,0,2)], [(0,1,2)], scene.collection)
uv = scatter.project_uv(scene,test)
assert uv.data[0].uv.x < .5 < uv.data[1].uv.x and abs(uv.data[2].uv.x-.5) < 1e-5
bpy.data.objects.remove(test,do_unlink=True)
print('PASS',len(a),'instances with spacing and boundary clearance, seed replay and projected UVs')
if args:
    output = Path(args[1]).absolute()
    if output.exists() or output.suffix != '.blend' or output.is_symlink():
        raise ValueError('Expected a new .blend path')
    # Reproject a narrow, subdivided floor strip so the props darken their contact patches.
    ground = mesh('Projected floor', [(x,-2 + i*.025,0) for i in range(129) for x in (-5,5)],
                  [(i,i+1,i+3,i+2) for i in range(0,256,2)], scene.collection)
    material = scatter.project_texture(scene, ground, plate)
    tree = material.node_tree
    ao = tree.nodes.new('ShaderNodeAmbientOcclusion')
    ao.location = (-550,-460)
    ao.samples = 8
    ao.inputs['Distance'].default_value = .55
    shader = next(n for n in tree.nodes if n.type == 'EMISSION')
    tree.links.new(ao.outputs['AO'], shader.inputs['Strength'])
    ground.visible_diffuse = False
    for screen in bpy.data.screens:
        for area_view in screen.areas:
            if area_view.type == 'VIEW_3D':
                space = area_view.spaces.active
                space.region_3d.view_perspective = 'CAMERA'
                space.shading.color_type = 'TEXTURE'
                space.overlay.show_overlays = False
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)
