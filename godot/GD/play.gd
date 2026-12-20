extends Node3D
var bake = "--bake" in OS.get_cmdline_user_args()
var cfg=JSON.parse_string(FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://")+"../setup.json"))
var tick=-30
var bodies=[]
var frames=[]
var ball
func v(a):
    return Vector3(a[0],a[1],a[2])
func body(pos,sz,mass,friction,bounce):
    var b=RigidBody3D.new() if mass>0 else StaticBody3D.new()
    var col=CollisionShape3D.new()
    if typeof(sz)==TYPE_VECTOR3:
        col.shape=BoxShape3D.new()
        col.shape.size=sz
    else:
        col.shape=SphereShape3D.new()
        col.shape.radius=sz
    b.position=pos
    b.physics_material_override=PhysicsMaterial.new()
    b.physics_material_override.friction=friction
    b.physics_material_override.bounce=bounce
    if mass>0:
        b.mass=mass
        b.linear_damp_mode=RigidBody3D.DAMP_MODE_REPLACE
        b.linear_damp=0.0
        b.angular_damp=0.5
    b.add_child(col)
    add_child(b)
    if not bake:
        show_body(b,col.shape)
    return b
func _ready():
    if not bake:
        preview()
    Engine.physics_ticks_per_second=120
    print(ProjectSettings.get_setting("physics/3d/physics_engine"))
    body(Vector3(0,-0.1,0),Vector3(16,0.2,12),0,0.52,0)
    for box in cfg.stage:
        body((v(box.min)+v(box.max))/2,v(box.max)-v(box.min),0,0.5,0)
    for xyz in cfg.stack:
        bodies.append(body(v(xyz),Vector3.ONE*cfg.size,0.125,0.48,0.11))
    ball=body(v(cfg.launch),cfg.radius,cfg.mass,0.23,0.52)
    ball.freeze=true
    bodies.push_front(ball)
func _physics_process(_delta):
    if tick==0:
        ball.freeze=false
        ball.linear_velocity=v(cfg.velocity)
    if bake and tick>=0 and tick%5==0:
        var frame=[]
        for b in bodies:
            var p=b.position
            var q=b.quaternion
            frame.append([p.x,p.y,p.z,q.x,q.y,q.z,q.w])
        frames.append(frame)
    tick+=1
    if frames.size()>=217:
        var f=FileAccess.open("res://poses.json",FileAccess.WRITE)
        if not f:
            get_tree().quit(1)
            return
        f.store_string(JSON.stringify(frames))
        f.close()
        get_tree().quit()

func preview():
    var camera=Camera3D.new()
    add_child(camera)
    camera.position=Vector3(3,2.6,5)
    camera.look_at(Vector3(1,0.4,0.3))
    camera.fov=42
    var light=DirectionalLight3D.new()
    light.rotation_degrees=Vector3(-55,-25,0)
    light.shadow_enabled=true
    add_child(light)
    var env=Environment.new()
    env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color=Color.WHITE
    env.ambient_light_energy=0.45
    camera.environment=env

func show_body(b,shape):
    var mi=MeshInstance3D.new()
    var mat=StandardMaterial3D.new()
    if shape is SphereShape3D:
        mi.mesh=SphereMesh.new()
        mi.mesh.radius=shape.radius
        mi.mesh.height=2*shape.radius
        mat.albedo_color=Color("#ffcd2b")
    else:
        mi.mesh=BoxMesh.new()
        mi.mesh.size=shape.size
        mat.albedo_color=Color("#cb9973")
        if b is RigidBody3D:
            mat.albedo_color=Color(["#38b7ae","#fd9829","#b3272b","#153752","#99cb48","#f45932"][bodies.size()%6])
    mi.material_override=mat
    b.add_child(mi)

func _unhandled_key_input(event):
    if event.is_action_pressed("ui_accept") and not bake:
        get_tree().reload_current_scene()
