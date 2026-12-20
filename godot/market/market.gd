extends Node3D
const NAMES=["Nour","Cart","Shop"]
const HEIGHT=[1.72,2.16,3.2]
var cam:Camera3D
var models=[]
var group=Node3D.new()
var elapsed=0.0
var paused=false
var batch=false
var mode=0

func load_model(folder,i):
    var path="res://"+folder+"/"+NAMES[i]+".glb"
    if not ResourceLoader.exists(path):
        push_error("Missing "+path)
        return false
    var obj=load(path).instantiate()
    var pivot=Node3D.new()
    group.add_child(pivot)
    pivot.add_child(obj)
    var box=AABB()
    var count=0
    for m in obj.find_children("*","MeshInstance3D",true,false):
        if not m.mesh: continue
        var local=pivot.global_transform.affine_inverse()*m.global_transform*m.get_aabb()
        box=box.merge(local) if count else local
        count+=1
        for k in m.mesh.get_surface_count():
            var src=m.get_active_material(k)
            var mat=src.duplicate() if src is BaseMaterial3D else StandardMaterial3D.new()
            mat.diffuse_mode=BaseMaterial3D.DIFFUSE_TOON
            mat.specular_mode=BaseMaterial3D.SPECULAR_DISABLED
            mat.cull_mode=BaseMaterial3D.CULL_DISABLED
            m.set_surface_override_material(k,mat)
    if not count or box.size.y<=0: return false
    print(path," bounds ",box," surfaces ",count)
    obj.position-=Vector3(box.get_center().x,box.position.y,box.get_center().z)
    pivot.scale=Vector3.ONE*HEIGHT[i]/box.size.y
    models.append(pivot)
    return true

func shot(t):
    var idx=mode if mode else int(t/3.0)%4
    var u=fmod(t,3.)/3.
    var target=Vector3(0,1.53,0)
    var distance=8.35
    var angle=lerp(-.23,.23,u)
    for i in 3:
        models[i].visible=idx==0 or idx==i+1
        models[i].position=[Vector3(-.32,0,1.65),Vector3(-2.05,0,.51),Vector3(1.45,0,-.51)][i] if not idx else Vector3.ZERO
        models[i].rotation.y=[.19,.12,-.14][i] if not idx else 0.
    if idx:
        target.y=HEIGHT[idx-1]*.49
        distance=HEIGHT[idx-1]*1.78
        angle=TAU*u
    cam.position=target+Vector3(sin(angle),.19,cos(angle))*distance
    cam.look_at(target)

func _ready():
    var args=OS.get_cmdline_user_args()
    var folder="meshy" if "--meshy" in args else "blender"
    add_child(group)
    for i in 3:
        if not load_model(folder,i):
            batch=true
            get_tree().quit(1)
            return
    cam=Camera3D.new()
    cam.fov=40
    add_child(cam)
    var env=Environment.new()
    env.background_mode=Environment.BG_COLOR
    env.background_color=Color("f5d7ac")
    env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color=Color("fff2dd")
    env.ambient_light_energy=.73
    cam.environment=env
    var light=DirectionalLight3D.new()
    add_child(light)
    light.rotation_degrees=Vector3(-47,-32,0)
    light.shadow_enabled=true
    light.light_energy=1.08
    var floor_mesh=MeshInstance3D.new()
    floor_mesh.mesh=PlaneMesh.new()
    floor_mesh.mesh.size=Vector2(60,60)
    floor_mesh.material_override=StandardMaterial3D.new()
    floor_mesh.material_override.albedo_color=Color("d5ac83")
    add_child(floor_mesh)
    shot(0.)
    if "--check" in args or "--render" in args:
        batch=true
        var render="--render" in args
        var path="res://renders/"+folder+"/"
        DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(path))
        for frame in 288:
            shot(frame/24.)
            if render:
                await RenderingServer.frame_post_draw
                if get_viewport().get_texture().get_image().save_png(path+"%03d.png"%frame)!=OK:
                    get_tree().quit(2)
                    return
        print("PASS ",folder)
        get_tree().quit()

func _process(dt):
    if batch or paused:return
    elapsed=fmod(elapsed+dt,12.)
    shot(elapsed)

func _unhandled_key_input(event):
    if batch or not event.pressed:return
    if event.keycode==KEY_SPACE:paused=not paused
    if event.keycode>=KEY_0 and event.keycode<=KEY_3:
        mode=event.keycode-KEY_0
        elapsed=0.
        shot(0.)
