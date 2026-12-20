extends Node3D
const MODES=["A-Low-Poly","B-Toon","C-Twilight"]
var cam:Camera3D
var cases=[]
var bulbs=[]
var mode=0
var sky:ProceduralSkyMaterial
var env:Environment
var key:DirectionalLight3D
var world:Node3D
var orb=Vector3(.419,1.699,.08)
var inputs=[]

func material(hex):
    var m=StandardMaterial3D.new()
    m.albedo_color=Color(hex)
    m.roughness=.85
    if hex=="cf7951" or hex=="967062":
        m.albedo_texture=load("res://assets/clay_plaster.jpg" if hex=="cf7951" else "res://assets/patterned_paving.jpg")
        m.uv1_triplanar=true
        m.uv1_world_triplanar=true
        m.uv1_scale=Vector3.ONE*.43
    if hex in ["ffda72","41ffef","ffce7f"]:
        m.emission_enabled=true
        m.emission=m.albedo_color
        m.emission_energy_multiplier=2.4
    return m

func place(mesh,pos,col):
    var item=MeshInstance3D.new()
    item.mesh=mesh
    item.position=pos
    mesh.material=material(col)
    world.add_child(item)
    return item

func box(x,y,z,w,h,d,c,angle=0.0):
    var shape=BoxMesh.new()
    shape.size=Vector3(w,h,d)
    var ob=place(shape,Vector3(x,y,z),c)
    ob.rotation.z=angle
    return ob

func drum(x,y,z,r,h,c,top=1.0):
    var m=CylinderMesh.new()
    m.radial_segments=12
    m.rings=1
    m.height=h
    m.top_radius=r*top
    m.bottom_radius=r
    return place(m,Vector3(x,y,z),c)

func bulb(pos,c,power,r):
    var l=OmniLight3D.new()
    l.position=pos
    l.light_color=Color(c)
    l.omni_range=r
    add_child(l)
    bulbs.append([l,power])

func asset(file,x=0.,y=0.,z=0.,s=1.,angle=0.):
    var scene=load("res://"+file)
    if not scene:
        push_error("Missing "+file)
        get_tree().quit(1)
        return
    var item=scene.instantiate()
    world.add_child(item)
    item.position=Vector3(x,y,z)
    item.scale=Vector3.ONE*s
    item.rotation.y=angle
    inputs.append(file)

func market():
    world=Node3D.new()
    add_child(world)
    asset("cast.glb")
    box(0,-.09,-5,22,.17,22,"967062")
    var red="af3834"
    var blue="134456"
    var wood="5c3031"
    var brass="dd902e"
    # Stall and kilim
    asset("assets/kitchentable_A_large.gltf",.89,.001,-.169,.46)
    box(.89,.675,-.19,1.38,.445,.81,wood)
    box(.89,.91,-.19,1.433,.075,.86,"ab5329")
    box(.89,.855,.222,1.401,.028,.026,brass)
    box(.575,.95,-.06,.425,.013,.65,red)
    box(.575,.595,.265,.425,.71,.016,red)
    for k in range(3):
        var y=.365+.223*k
        for x in [.469,.681]:
            box(x,y,.28,.142,.142,.012,"ffcc74",PI/4)
            box(x,y,.293,.093,.093,.01,blue,PI/4)
            box(x,y,.303,.04,.04,.01,"fa663a",PI/4)
    for i in range(17):
        box(.375+i*.025,.21,.267,.009,.074+.025*sin(i),.01,"ffd27a")
    asset("assets/bottle_A_green.glb",.672,.957,.081,.216)
    asset("assets/bottle_B_brown.glb",.254,.954,.043,.156)
    asset("assets/coin_stack_large.glb",.383,.96,.132,.078)
    asset("assets/chest_gold.glb",.495,.96,-.216,.178,-.17)
    asset("assets/barrel_large.glb",-1.01,0,-1.15,.385)
    asset("assets/crate_tomatoes.gltf",-.865,.775,-1.13,.238,.31)
    asset("assets/crate_onions.gltf",-.79,0,-.86,.217,-.17)
    asset("assets/shelf_small_candles.glb",1.054,1.155,-1.743,.948)
    # Recessed storefront
    box(1.39,1.73,-1.84,1.93,3.46,.21,blue)
    for i in range(11):
        box(.47+i*.18,1.16,-1.72,.024,2.32,.02,"296267")
    for i in range(12):
        var x=.461+i*.147
        var c="db4432" if i%2 else "ffe2a7"
        box(x,2.294,-1.067,.148,.053,1.36,c).rotation.x=.287
        box(x,2.035,-.416,.148,.16,.047,c)
        drum(x,1.956,-.416,.073,.047,c).rotation.x=PI/2
    # Hanging lantern
    box(1.38,3.52,-1.89,1.91,2.08,.24,"cf7951")
    for x in [.87,1.65]:
        box(x,3.14,-1.732,.563,.994,.1,wood)
        box(x,3.14,-1.66,.475,.884,.08,"ffce7f")
        for k in range(5):
            box(x-.22+.11*k,3.14,-1.604,.018,.921,.03,wood)
        for k in range(7):
            box(x,2.72+.14*k,-1.6,.539,.019,.025,wood)
        box(x,2.6,-1.595,.685,.08,.324,blue)
        for k in range(6):
            var stem=x-.246+.093*k
            box(stem,2.55,-1.416,.034,.215,.038,"31573e",sin(k)*.32)
            for j in range(3):
                box(stem+.03*cos(j*3),2.624-j*.091,-1.39,.082,.055,.068,["568450","829530","548339"][j],cos(j*3)*.52)
    for i in range(6):
        var x=-2.5+i*.88
        var h=2.41+.29*sin(i*5)
        box(x,h*.5,-9,.91,h,1,"925258")
        for j in range(3):
            box(x-.28+j*.28,h-.34,-8.487,.094,.235,.037,"ffc980")
    var lx=.738
    drum(lx,1.953,-.3,.005,.302,wood)
    drum(lx,1.861,-.3,.101,.097,brass,.15)
    drum(lx,1.741,-.3,.072,.153,"ffda72",1.14)
    drum(lx,1.646,-.3,.022,.057,brass,4)
    for i in range(6):
        drum(lx+.079*cos(i*PI/3),1.74,-.3+.079*sin(i*PI/3),.006,.147,wood)
    bulb(Vector3(lx,1.74,-.157),"ffaa47",.48,1.15)
    # Facades with shutters and mashrabiya rails
    for side in [-1,1]:
        for k in range(5):
            var z=-3.63-2.45*k
            var x=side*(1.46+.15*(k%2))
            box(x+side,2.635,z,2,5.34+.25*sin(k*5),2.45,"cf7951")
            for h in [1.17,2.89,4.6]:
                box(x,h,z,.12,1.08,1.09,wood)
                box(x-side*.08,h,z,.09,.94,.88,"ffce7f" if k%2 else "23344c")
                for j in [-1,1]:
                    box(x-side*.15,h,z+j*.64,.1,1.05,.33,blue)
                    for a in range(7):
                        box(x-side*.217,h-.392+.126*a,z+j*.64,.04,.04,.317,"327070")
                box(x-side*.16,h,z,.05,.98,.053,wood)
                if h>2:
                    box(x-side*.308,h-.58,z,.73,.103,1.7,wood)
                    box(x-side*.635,h-.05,z,.059,.055,1.7,wood)
                    for a in range(12):
                        box(x-side*.636,h-.338,z-.77+a*.139,.029,.55,.028,wood)
    # Distant Cairo skyline
    for i in range(14):
        var x=i*1.04-7
        var h=2.6+1.46*sin(i*3.71)
        var c="8e525d" if i%2 else "bb6852"
        box(x,h*.5,-16,1.06,h,2,c)
        if i%2:
            for j in range(7):
                drum(x,h+.09*j,-15.93,.508*sqrt(1.-pow(j/7.,2)),.1,c)
    for x in [-.95,1.23]:
        drum(x,3.07,-13,.184,6.14,"965345")
        for h in [4.73,5.62,6.16]:
            drum(x,h,-13,.319,.153,"5f3945")
        drum(x,6.71,-13,.213,.98,"bb704e",.05)
    # Draped laundry on a line
    for i in range(20):
        var x=(i-10)*.143
        var y=3.18+.17*x*x
        box(x,y,-3.35,.164,.018,.017,wood,.34*x)
        if i in [3,6,9,14,17]:
            var c=[red,"ffebbd",blue,"ffebbd",red][[3,6,9,14,17].find(i)]
            box(x,y-.23,-3.35,.33,.481,.025,c,.13*x)
            box(x,y-.421,-3.321,.31,.018,.02,brass,.13*x)
    for i in range(21):
        var a=PI*(i+.5)/21
        box(1.213*cos(a),1.684+1.213*sin(a),.512,.19,.62,.34,["753c31","854332","99523b"][i%3],a+PI/2)
    var jewel=Node3D.new()
    world.add_child(jewel)
    jewel.position=orb
    jewel.rotation=Vector3(.39,.65,-.2)
    for i in range(3):
        for s in [-1,1]:
            for t in [-1,1]:
                var dims=Vector3.ONE*.008
                dims[i]=.137
                var pt=Vector3.ZERO
                pt[(i+1)%3]=s*.067
                pt[(i+2)%3]=t*.067
                var edge=box(0,0,0,dims.x,dims.y,dims.z,"ffda72")
                edge.reparent(jewel,false)
                edge.position=pt
    var gem=box(0,0,0,.13,.13,.13,"41ffef")
    gem.reparent(jewel,false)
    bulb(orb,"27fff2",.52,.75)

func lights():
    cam=Camera3D.new()
    cam.position=Vector3(0,1.34,3.8)
    cam.fov=42
    add_child(cam)
    var system=WorldEnvironment.new()
    env=Environment.new()
    system.environment=env
    add_child(system)
    env.background_mode=Environment.BG_SKY
    env.sky=Sky.new()
    sky=ProceduralSkyMaterial.new()
    env.sky.sky_material=sky
    env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
    env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
    env.fog_enabled=true
    env.fog_light_energy=.78
    key=DirectionalLight3D.new()
    add_child(key)
    key.rotation_degrees=Vector3(-32,-27,0)
    key.shadow_enabled=true
    key.directional_shadow_max_distance=24
    var bounce=DirectionalLight3D.new()
    add_child(bounce)
    bounce.rotation_degrees=Vector3(-21,141,0)
    bounce.light_color=Color("ffb450")
    bounce.light_energy=.93

func variants():
    for ob in world.find_children("*","MeshInstance3D",true,false):
        if not ob.mesh:continue
        for i in range(ob.mesh.get_surface_count()):
            var mat=ob.get_active_material(i)
            if not mat is StandardMaterial3D:
                mat=StandardMaterial3D.new()
            var toon=mat.duplicate()
            toon.diffuse_mode=BaseMaterial3D.DIFFUSE_TOON
            toon.specular_mode=BaseMaterial3D.SPECULAR_DISABLED
            toon.roughness=.22
            if toon.uv1_triplanar:
                toon.albedo_texture=null
            var hybrid=mat.duplicate()
            hybrid.rim_enabled=true
            hybrid.rim=.38
            hybrid.rim_tint=.48
            if mat.emission_enabled:
                hybrid.emission_energy_multiplier=4.5
            cases.append([ob,i,mat,toon,hybrid])
        if ob.name.begins_with("Nour") or ob.name.begins_with("Amm"):
            var shell=ob.mesh.create_outline(.0027)
            if shell:
                var stroke=StandardMaterial3D.new()
                stroke.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
                stroke.albedo_color=Color("21132b")
                var line=MeshInstance3D.new()
                line.mesh=shell
                line.material_override=stroke
                line.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
                line.add_to_group("ink")
                ob.add_child(line)

func apply_style(n):
    mode=n
    for a in cases:
        a[0].set_surface_override_material(a[1],a[n+2])
    for line in get_tree().get_nodes_in_group("ink"):
        line.visible=n==1
    sky.sky_top_color=Color(["58548c","5867bb","151557"][n])
    sky.sky_horizon_color=Color(["ffbf75","ffba60","ff777e"][n])
    sky.sky_curve=.32
    sky.ground_horizon_color=sky.sky_horizon_color
    env.ambient_light_color=Color(["ffdec6","ffe5c3","92b5ff"][n])
    env.ambient_light_energy=[.61,.45,.51][n]
    env.fog_density=[.029,.019,.038][n]
    env.fog_light_color=Color(["f09973","f79b78","9063bf"][n])
    env.glow_enabled=n!=1
    env.glow_intensity=1.11 if n==2 else .5
    key.light_color=Color(["ffdc99","ffe2bd","ffc281"][n])
    key.light_energy=[2.05,1.55,1.05][n]
    for pair in bulbs:
        pair[0].light_energy=pair[1]*[.85,.54,2.15][n]
    DisplayServer.window_set_title("Copper Lane | "+MODES[n]+" | 1 2 3")

func _unhandled_key_input(event):
    if event.pressed and event.keycode in [KEY_1,KEY_2,KEY_3]:
        apply_style(event.keycode-KEY_1)

func _ready():
    market()
    lights()
    variants()
    var args=OS.get_cmdline_user_args()
    print("Loaded ",inputs.size()," models, ",cases.size()," surfaces, ",get_tree().get_nodes_in_group("ink").size()," ink meshes")
    if "--check" in args:
        for i in range(3):
            apply_style(i)
        get_tree().quit(0 if inputs.size()==10 and cases.size()>400 and get_tree().get_nodes_in_group("ink").size()>10 else 2)
        return
    apply_style(0)
    if not "--render" in args:return
    if DisplayServer.get_name()=="headless":
        get_tree().quit(3)
        return
    var path=ProjectSettings.globalize_path("res://renders/")
    DirAccess.make_dir_recursive_absolute(path)
    var report={"device":RenderingServer.get_video_adapter_name(),"method":RenderingServer.get_current_rendering_method(),"files":[]}
    for i in range(3):
        apply_style(i)
        var start=Time.get_ticks_msec()
        for frame in range(18):
            await RenderingServer.frame_post_draw
        var picture=get_viewport().get_texture().get_image()
        var filename=MODES[i]+".png"
        if picture.get_size()!=Vector2i(1080,1920) or picture.save_png(path+filename)!=OK:
            push_error("Check viewport dimensions and output permissions")
            get_tree().quit(4)
            return
        report.files.append({"file":filename,"capture_ms_including_warmup":Time.get_ticks_msec()-start})
        print("Saved ",path+filename)
    var log_file=FileAccess.open(path+"capture.json",FileAccess.WRITE)
    log_file.store_string(JSON.stringify(report,"  "))
    log_file.close()
    get_tree().quit()
