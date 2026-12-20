extends Node3D
var h
var cam=Camera3D.new()
var t=0.
var voice=false
var close=false
var batch=false
var ok=true
func require(v,what):
    if not v:
        ok=false
        push_error(what)

func _ready():
    h=preload("res://hoba.tscn").instantiate()
    add_child(h)
    var args=OS.get_cmdline_user_args()
    add_child(cam)
    cam.projection=Camera3D.PROJECTION_ORTHOGONAL
    var env=Environment.new()
    env.background_mode=Environment.BG_COLOR
    env.background_color=Color("679697")
    env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color=Color("ffeedd")
    env.ambient_light_energy=.74
    cam.environment=env
    var sun=DirectionalLight3D.new()
    add_child(sun)
    sun.rotation_degrees=Vector3(-32,-35,0)
    sun.light_energy=1.15
    var path=OS.get_environment("HOBA_LINE")
    voice=not path.is_empty()
    close=voice
    if voice:
        if not h.speak(path+".wav",path+".json","Smirk",.6,"--check" not in args and "--capture" not in args):
            push_error("Invalid line")
            get_tree().quit(2)
            return
        h.line_ended.connect(func(): get_tree().quit() if "--play-once" in args else h.audio.stop())
    frame(0.)
    if "--check" in args:
        batch=true
        verify()
    elif "--capture" in args:
        batch=true
        if DisplayServer.get_name()=="headless":
            get_tree().quit(3)
            return
        if voice:
            h.playing_line=false
            h.audio.stop()
        var count=ceili(h.audio.stream.get_length()*24.) if voice else 231
        DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://renders/frames"))
        for j in count:
            var time=j/24.
            if voice:h.sample(time,"Smirk",.6,time)
            else:frame(time)
            await RenderingServer.frame_post_draw
            var image=get_viewport().get_texture().get_image()
            if image.save_png("res://renders/frames/%06d.png"%j)!=OK:
                get_tree().quit(4)
                return
        print("HOBA_OK")
        get_tree().quit()

func frame(time):
    if close:
        cam.position=Vector3(0,1.46,4)
        cam.size=.84
    else:
        cam.position=Vector3(0,.89,4)
        cam.size=2.01
    if voice:return
    var j=int(time/1.6)%6
    var m=["","Smirk","Shock","Doubt","Anger","Laugh"][j]
    var f=fmod(time,1.6)
    var amt=smoothstep(0.,.19,f)*(1.-smoothstep(1.36,1.6,f))
    h.sample(time,m,amt,-1.,time,.88*smoothstep(2.38,2.89,time)*(1.-smoothstep(3.,3.4,time)),smoothstep(5.,5.5,time)*(1.-smoothstep(6.,6.4,time)))
func _process(delta):
    if batch:return
    t=fmod(t+delta,9.6)
    frame(t)
func _unhandled_key_input(e):
    if e.pressed and e.keycode==KEY_SPACE:close=not close

func verify():
    var face=h.a.face
    var s=h.a.s
    require(s.get_bone_count()==52 and face.get_blend_shape_count()==19,"rig")
    var curl=0.
    var step=0.
    for j in 240:
        frame(j/24.)
        for k in s.get_bone_count():require(s.get_bone_global_pose(k).is_finite(),"bone")
        step=max(step,abs(h.pos(h.a,"LeftFoot").z-h.pos(h.a,"RightFoot").z))
        var b=h.a.id.LeftHandIndex2
        curl=max(curl,s.get_bone_pose_rotation(b).angle_to(s.get_bone_rest(b).basis.get_rotation_quaternion()))
    if not voice:require(step>.2 and curl>.8 and h.a.foot_err<.003,"limbs")
    for k in face.get_blend_shape_count():
        var key=face.mesh.get_blend_shape_name(k)
        h.weight(h.a,key,1.)
        require(face.get_blend_shape_value(k)>.99,key)
        h.weight(h.a,key,0.)
    for c in h.cues:
        var mid=(c.start+c.end)*.5
        h.sample(mid,"Smirk",.8,mid)
        var sum_weights=0.
        for key in "ABCDEFGH":
            var val=face.get_blend_shape_value(face.find_blend_shape_by_name("viseme_"+key))
            sum_weights+=val
            if c.value==key and c.end-c.start>.071:require(val>.98,"viseme")
        if c.value=="X" and c.end-c.start>.071:require(sum_weights<.01,"silence")
        require(sum_weights<=1.001,"blend")
    print("bones=",s.get_bone_count()," keys=",face.get_blend_shape_count()," cues=",h.cues.size()," step=",step," curl=",curl)
    if ok and h.valid:print("HOBA_OK")
    get_tree().quit(0 if ok and h.valid else 1)
