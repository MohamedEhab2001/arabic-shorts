extends Node3D
const Acting=preload("res://performance.gd")
const FPS=48
var shop=preload("res://clock_shop.gd").new()
var camera=preload("res://coverage.gd").new()
var hero=preload("res://shop_hero.gd").new()
var seller=preload("res://seller.gd").new()
var caption=Label.new()
var flash=ColorRect.new()
var lines=JSON.parse_string(FileAccess.get_file_as_string("res://speech.json"))
var cuts=JSON.parse_string(FileAccess.get_file_as_string("res://cuts.json"))
var total=int(cuts[-1][0]*FPS)
var failed=false

func _ready():
    add_child(shop)
    add_child(hero)
    add_child(seller)
    hero.position=Vector3(-.65,0,0)
    seller.position=Vector3(.65,0,0)
    hero.rotation.y=.98
    seller.rotation.y=-.98
    add_child(camera)
    camera.near=.018
    camera.current=true
    var env=Environment.new()
    env.background_mode=Environment.BG_COLOR
    env.background_color=Color("192139")
    env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color=Color("f5e5ff")
    env.ambient_light_energy=.72
    env.glow_enabled=true
    env.glow_intensity=.27
    env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
    camera.environment=env
    for item in [[-32,28,.89,"ffe2c6"],[-25,-145,.91,"ffbc89"]]:
        var light=DirectionalLight3D.new()
        add_child(light)
        light.rotation_degrees=Vector3(item[0],item[1],0)
        light.light_energy=item[2]
        light.light_color=Color(item[3])
        light.shadow_enabled=item[1]>0
        light.shadow_normal_bias=1.8
        light.shadow_bias=.065
        light.directional_shadow_max_distance=9
    add_child(flash)
    flash.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(caption)
    caption.add_theme_font_override("font",shop.FONT)
    caption.add_theme_color_override("font_outline_color",Color("160d22"))
    caption.add_theme_constant_override("outline_size",16)
    caption.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
    caption.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
    caption.text_direction=Control.TEXT_DIRECTION_RTL
    caption.position=Vector2(30,1395)
    caption.size=Vector2(1020,210)
    call_deferred("run")

func stage(t):
    var shot=camera.frame(t,cuts)
    var rewind=smoothstep(24.68,27.46,t)
    var collect=smoothstep(31.56,36.22,t)
    var magic=Acting.window(t,24.58,27.69,.45)+Acting.window(t,31.44,36.38,.36)
    var minutes=545.-5.*rewind+5.*collect
    var calling=t>=27.48 and t<35.93
    shop.animate(t,minutes,magic,calling,"09:%02d"%int(floor(minutes-540+.001)),clampi(int((t-47.18)/.165)+1,0,7))
    shop.ledger.visible=shot=="book"
    flash.color=Color(.36,1.,.97,.55*maxf(0.,1.-minf(abs(t-27.44),abs(t-36.26))*6.)+.075*magic)
    var now=clampf(t-31.55,0.,4.68)
    var h=t-now
    var look=Acting.window(t,2.49,6.51,.54)+Acting.window(t,24.26,37.26,.42)+Acting.window(t,46.64,49.19,.3)
    var mood="Doubt"
    if (t>=6.1 and t<8.78) or (t>=24.57 and t<27.51) or (t>=36.23 and t<37.51) or t>47.36:mood="Shock"
    elif t>=20.44 and t<24.57 or t>=27.51 and t<36.23:mood="Smirk"
    elif t>=37.51 and t<42.1:mood="Anger"
    var wave=Acting.window(t,3.29,5.58)+Acting.window(t,8.12,9.91)+Acting.window(t,16.17,17.74)+Acting.window(t,20.7,23.29)+Acting.window(t,37.59,39.30)+Acting.window(t,42.21,44.21)
    wave*=.61+.14*sin(h*5.)
    var tilt=.10*sin(h*2.)*wave
    var walk=clampf((t-.76)*(.4/.44),0.,2.4)
    Acting.play(hero,"H",lines,h,mood,.76,wave,.33*smoothstep(2.48,3.53,t)-.17*look,.40*look-.024,tilt,walk,t)
    var reaching=Acting.window(t,28.63,36.73,.46)
    var touch=Acting.window(t,23.56,25.29,.42)
    Acting.reach(hero,"Right",Vector3(-.177,1.18,.208),reaching)
    Acting.reach(hero,"Left",Vector3(-.20,1.20,-.18),touch)
    var smile=Acting.window(t,17.66,25.6)+Acting.window(t,30.22,36.34)+Acting.window(t,44.4,54.4)
    var s_wave=Acting.window(t,6.,7.37)+Acting.window(t,12.72,15.58)+Acting.window(t,39.82,41.9)
    var down=Acting.window(t,10.5,13.)+Acting.window(t,23.75,27.71)+Acting.window(t,45.37,48.25)
    Acting.play(seller,"S",lines,t,"Smirk" if smile>.5 else "Doubt",.59,s_wave*.66,-.31+.17*down,.43*down,.045+.051*smile)
    seller.a.s.set_bone_pose_scale(seller.a.id.Head,Vector3.ONE*1.32)
    Acting.reach(seller,"Right",Vector3(.194,1.23,-.23),Acting.window(t,10.56,13.7)+Acting.window(t,24.11,27.85)+Acting.window(t,30.31,36.35))
    caption.position.y=40 if shot=="entry" else 1395
    caption.text=""
    for line in lines:
        if t>=line[0] and t<line[1]:
            caption.text=line[3]
            caption.modulate=Color.WHITE if line[2]=="H" else Color("ffda88")
            var fs=56
            while shop.FONT.get_string_size(caption.text,HORIZONTAL_ALIGNMENT_LEFT,-1,fs).x>880 and fs>32:fs-=2
            caption.add_theme_font_size_override("font_size",fs)
            break
    return shot

func run():
    var verify="--check" in OS.get_cmdline_user_args()
    var preview="--preview" in OS.get_cmdline_user_args()
    var folder=ProjectSettings.globalize_path("res://").path_join("../preview-frames" if preview else "../frames").simplify_path()
    if preview:total=10*FPS
    var seen={}
    for n in total:
        var t=float(n)/FPS
        var shot=stage(t)
        if verify:
            var subjects=[]
            if shot in ["entry","hero","h_close","reach","pair","high"]:subjects.append(hero)
            if shot in ["seller","s_close"] or (shot=="pair" and t>=2.86):subjects.append(seller)
            for obj in subjects:
                var eye=obj.a.s.to_global(obj.pos(obj.a,"Head")+Vector3(0,.113,.13))
                var point=camera.unproject_position(eye)
                if not Rect2(115,195,850,1110).has_point(point):
                    if not failed:push_error("Face outside safe area at %s %s %s"%[t,shot,point])
                    failed=true
                # Keep the whole head in frame even when the actor turns or leans.
                for shift in [Vector3.UP*.29,Vector3.DOWN*.19,camera.global_basis.x*.18,-camera.global_basis.x*.18]:
                    var edge=camera.unproject_position(eye+shift)
                    if not Rect2(18,22,1044,1320).has_point(edge):
                        if not failed:push_error("Head cropped at %s %s %s"%[t,shot,edge])
                        failed=true
            if shot=="entry":
                for side in ["LeftFoot","RightFoot"]:
                    var foot=hero.a.s.to_global(hero.pos(hero.a,side))
                    var sole=camera.unproject_position(foot-Vector3.UP*.085)
                    if not Rect2(42,0,996,1850).has_point(sole):
                        if not failed:push_error("Foot cropped at %s %s"%[t,sole])
                        failed=true
            if shot in ["phone","book","clock","reach"]:
                var prop=shop.phone if shot in ["phone","reach"] else (shop.clock if shot=="clock" else shop.ledger)
                var point=camera.unproject_position(prop.global_position)
                if not Rect2(75,180,930,1220).has_point(point):
                    if not failed:push_error("Prop outside safe area at %s %s %s"%[t,shot,point])
                    failed=true
            seen[shot]=true
            if not (hero.valid and seller.valid and camera.global_transform.is_finite()):failed=true
            if n%96==0:await get_tree().process_frame
        else:
            await RenderingServer.frame_post_draw
            var img=get_viewport().get_texture().get_image()
            if img.get_size()!=Vector2i(1080,1920) or img.save_png(folder+"/%05d.png"%n)!=OK:
                push_error("Frame write failed at "+str(n)+" size "+str(img.get_size()))
                get_tree().quit(1)
                return
            if n%48==0:print("Frame ",n," / ",total)
    if verify and (hero.a.foot_err>.001 or seen.size()!=camera.lenses.size() or lines.size()!=18 or total!=2592):failed=true
    print("Peak ankle error (m) ",hero.a.foot_err)
    if not failed:print("EP01_OK ",total)
    get_tree().quit(1 if failed else 0)
