extends Node3D
const Acting=preload("res://performance.gd")
const FPS=48
var shop=preload("res://shop_props.gd").new()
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
    hero.position=Vector3(-.44,0,.015)
    seller.position=Vector3(.44,0,0)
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
    setup()
    call_deferred("run")

const C=preload("res://contact.gd")
const STOP=13.80
const START=28.86
var peak={}
var tip
var seen={}
var still
var previous={}

func setup():
    camera.lenses={
        "switch":[Vector3(-.03,1.66,1.02),Vector3(-.05,1.145,.185),46.],
        "duo":[Vector3(0,1.53,3.43),Vector3(0,1.28,.07),46.],
        "wide":[Vector3(-.09,1.39,4.1),Vector3(0,1.04,.05),43.],
        "hero":[Vector3(.45,1.55,1.91),Vector3(-.365,1.34,.07),39.],
        "seller":[Vector3(-.45,1.54,1.91),Vector3(.368,1.33,.084),39.],
        "work":[Vector3(-.36,1.96,1.97),Vector3(.253,1.285,.005),44.],
        "wave":[Vector3(-.09,1.54,2.84),Vector3(.012,1.316,.014),45.],
        "food":[Vector3(-.34,1.69,1.33),Vector3(.013,1.096,.43),41.],
        "eat":[Vector3(.10,1.49,1.96),Vector3(-.39,1.368,.15),39.],
        "chase":[Vector3(0,1.08,4.13),Vector3(0,.93,.4),46.]
    }
    shop.phone.hide()
    shop.ledger.hide()

func w(t,a,b,r=.26):
    return Acting.window(t,a,b,r)

func measure(key,actual,goal):
    var d=actual.distance_to(goal)
    peak[key]=maxf(peak.get(key,0.),d)

func step_side(t,actor):
    # Two soft steps toward the near corner of the bench, then back.
    var shift=.22*w(t,9.75,13.25,.88)
    actor.position.z+=shift
    for i in 2:
        var side="Left" if i==0 else "Right"
        var delay=.41 if i==0 else 0.
        var z=.22*(smoothstep(9.75+delay,10.22+delay,t)-smoothstep(12.37+delay,12.84+delay,t))
        var arc=sin(PI*clampf(z/.22,0.,1.))
        var ankle=actor.pos(actor.a,side+"Foot")+actor.global_basis.inverse()*Vector3(0,.057*arc,z-shift)
        C.leg(actor,side,ankle,.11*arc)

func block_actors(t,clock):
    var run_h=maxf(t-37.48,0.)
    var run_s=maxf(t-37.85,0.)
    hero.position=Vector3(-.44-.10*smoothstep(37.1,37.85,t),0,.015+run_h*1.52)
    seller.position=Vector3(.44+.045*smoothstep(37.5,38.,t),.016,run_s*1.63)
    hero.rotation.y=.96-.59*w(t,10.35,12.44)-.56*w(t,21.52,23.34)-.44*w(t,24.05,28.44)-.96*smoothstep(37.12,37.79,t)
    seller.rotation.y=-.97+.97*smoothstep(37.45,38.04,t)
    var curiosity=w(t,0.,1.34)+w(t,7.68,9.48)+w(t,12.19,14.36)+w(t,19.83,21.61)+w(t,27.87,29.32)
    var side_glance=w(t,9.51,10.54)+w(t,11.30,11.97)+w(t,16.18,17.63)+w(t,31.5,34.88)
    var mood="Doubt"
    if (t>.97 and t<3.33) or (t>14 and t<17.47) or t>31.65:mood="Shock"
    elif (t>17.47 and t<19.8) or (t>27.35 and t<28.03):mood="Laugh"
    elif t>19.8 or t>10.27 and t<12.47:mood="Smirk"
    var yaw=.32+.19*side_glance-.37*curiosity-.69*w(t,10.39,11.53)-.33*w(t,21.57,23.18)-.47*w(t,24.1,28.25)
    yaw=lerpf(yaw,.72*w(t,38.09,38.95),smoothstep(37.14,37.72,t))
    var pitch=.47*curiosity-.12*w(t,10.41,12.13)+.16*w(t,21.73,22.35)+.14*w(t,32.05,32.54,.14)
    var tilt=.14*w(t,3.,4.1)-.14*w(t,11.34,12.15)+.12*w(t,25.32,27.5)*sin(8*t)
    Acting.play(hero,"H",lines,t,mood,.74,.42*w(t,17.54,19.43),yaw,pitch,tilt)
    if t>=9.75 and t<13.25:step_side(t,hero)
    var work=w(clock,4.05,10.57,.5)+w(clock,11.99,14.39,.34)
    var warning=w(clock,.57,3.18)+w(clock,10.29,11.86)
    var gaze=-.34+.33*work-.18*warning+.53*smoothstep(22.33,22.97,clock)
    Acting.play(seller,"S",lines,clock,"Smirk" if t>29.76 and t<36.72 else "Doubt",.79,0.,gaze,.39*work+.18*w(clock,14.01,15.16),-.11*warning,-1.,t)
    seller.a.s.set_bone_pose_scale(seller.a.id.Head,Vector3.ONE*1.32)
    # Lean in to inspect the mechanism and keep that exact pose through the gag.
    var lean=.21*work
    seller.pose(seller.a,"Spine",Quaternion(Vector3.RIGHT,lean))
    seller.pose(seller.a,"Spine2",Quaternion(Vector3.RIGHT,lean))

func button(t,press):
    var pad=shop.SWITCH+Vector3.UP*(.099-.023*press)
    if t<2.93:
        var swat=Vector3(-.015,1.222,.211)
        var start=Vector3(-.33,1.27,.224)
        var pos=C.path(t,[[0.,start],[.83,swat],[.97,swat],[1.18,Vector3(-.486,1.53,.288)],[1.77,Vector3(-.49,1.37,.39)],[2.6,start]])
        var hit=C.hand(hero,"Right",pos,Vector3(1,-.64,-.15),1.-smoothstep(1.72,2.50,t),.68,true)
        var aim=C.path(t,[[.56,Vector3(.22,1.44,.23)],[.9,swat+Vector3.UP*.009],[1.15,Vector3(-.025,1.26,.23)],[1.68,Vector3(.22,1.28,.234)]])
        var block=C.hand(seller,"Left",aim,Vector3(-1,-.37,.14),w(t,.29,2.24,.28),.12)
        if abs(t-.90)<.013:measure("swat",block,hit)
    if t>=11.95 and t<14.59 or t>=28.03 and t<29.45:
        var second=t>25.
        var dt=t-(START if second else STOP)
        var power=w(dt,-.53 if second else -.81,.57,.29)
        var approach=1.-w(dt,-.24,.28,.19)
        var target=pad+Vector3(-.059,.119,.012)*approach
        tip=C.hand(hero,"Left" if second else "Right",target,Vector3(.62,-1.,.19 if second else -.27),power,.77,true)
        if abs(dt)<.047:measure("second press" if second else "first press",tip,pad)

func disguise(t):
    var src=C.head(seller,Vector3(0,.141,.185))
    var dst=C.head(hero,Vector3(0,.159,.152))
    var mid=Transform3D(Basis(Vector3.UP,-.15),Vector3(-.145,1.467,.228))
    var glasses=src.interpolate_with(mid,smoothstep(23.49,23.93,t)).interpolate_with(dst,smoothstep(23.93,24.39,t))
    shop.frames.global_transform=glasses
    if t>14.92 and t<17.37:
        var wave=Vector3(.026+.067*sin(11*t),1.467+.086*sin(8*t),.169)
        C.hand(hero,"Left",wave,Vector3(.24,1.,.35),w(t,14.92,17.37,.39),.035)
    if t>=23.08 and t<=24.93:
        var target=glasses*Vector3(lerpf(-.046,.079,smoothstep(23.78,24.35,t)),0,.008)
        var result=C.hand(hero,"Left",target,Vector3(1.,.26,.09),w(t,23.08,24.93,.36),.63)
        if t>=23.49 and t<=24.39:measure("glasses",result,target)

func lunch(t):
    var mouth=C.head(hero,Vector3(0,.078,.163)).origin
    var hold=Vector3(-.38,1.172,.39)
    var offset=Vector3(-.067,0.,.033)
    var target=C.path(t,[[21.11,shop.PLATE],[21.58,Vector3(-.215,1.244,.412)],[21.94,mouth+Vector3(-.068,0,.029)],[22.10,mouth+Vector3(-.068,0,.029)],[22.57,hold],[24.,Vector3(-.44,1.119,.357)],[25.7,hold],[30.,Vector3(-.399,1.116,.428)],[31.82,Vector3(-.377,1.359,.393)],[32.7,hold],[37.15,hold],[37.48,Vector3(-.447,1.48,.364)]])
    var grip=target+offset
    var palm=grip
    if t>=20.59 and t<37.81:
        palm=C.hand(hero,"Right",grip,Vector3(.93,lerpf(-.39,.32,smoothstep(21.11,21.73,t)),.63),smoothstep(20.59,21.11,t),.82)
    if t<21.11:shop.bread.position=shop.PLATE
    elif t<37.48:shop.bread.position=palm-offset
    else:
        var u=t-37.48
        shop.bread.position=Vector3(-.447,1.48,.364)+Vector3(-1.44,2.51,.29)*u-Vector3.UP*4.905*u*u
        shop.bread.rotation.z=-8.*u
        shop.bread.visible=u<.88
    if abs(t-21.11)<.011:measure("pickup",palm,grip)
    if abs(t-21.97)<.011:measure("bite",shop.bread.position+Vector3(.068,0,-.029),mouth)
    for part in shop.bite:part.visible=t<21.983
    for i in shop.crumbs.size():
        var dt=t-21.98-i*.011
        var crumb=shop.crumbs[i]
        crumb.visible=dt>0. and dt<.45
        if crumb.visible:crumb.position=mouth+Vector3(.34*sin(i*7.),.29+.043*i,.16)*dt-Vector3.UP*4.905*dt*dt
    var chew=w(t,21.78,22.16,.12)+w(t,22.19,23.06,.16)*(.36+.26*sin(t*21.))+.47*w(t,32.03,32.33,.10)
    if chew>0.:hero.weight(hero.a,"viseme_D",chew)

func screwdriver(t,clock):
    var rest=Vector3(.105,1.17,-.085)
    var bench=Vector3(.071,1.016,-.079)
    var repair=w(clock,4.,10.6)+w(clock,12.,14.9)
    var grip=Vector3(.293,1.22,-.17).lerp(rest,repair)
    grip.y+=.009*sin(clock*13)*repair
    var stow=w(t,29.02,36.82,.31)
    var lift=w(t,24.87,28.32,.33)
    var s_target=grip.lerp(bench,stow)
    var s_hand=Vector3.ZERO
    if t<=38.18:
        var roll=w(t,34.84,36.15,.36)
        s_hand=C.hand(seller,"Right",s_target.lerp(Vector3(.444,1.31,.24),roll),Vector3(-1,-.25,.44),1.-w(t,29.1,36.51,.36)+roll,.82)
        if roll>0.:C.hand(seller,"Left",Vector3(.47,1.256,.25),Vector3(-.46,.24,-1.),roll,.74)
    else:
        s_hand=seller.a.s.to_global(seller.pos(seller.a,"RightHandMiddle1"))
    if abs(t-36.53)<.013:measure("reclaim",s_hand,bench)
    if t<24.95 or t>=36.53:
        shop.tool.position=s_hand
    elif t<28.05:
        var target=C.path(t,[[24.95,rest],[25.34,Vector3(-.096,1.34,.12)],[25.78,Vector3(-.086,1.441,.255)],[27.34,Vector3(-.052,1.369,.234)],[27.79,Vector3(-.098,1.278,.04)],[28.05,bench]])
        shop.tool.position=C.hand(hero,"Left",target,Vector3(.78,.57,.32),1.,.76)
        if abs(t-24.96)<.013:measure("driver",shop.tool.position,rest)
    else:shop.tool.position=bench
    if t>=24.67 and t<24.95:C.hand(hero,"Left",rest,Vector3(.78,.57,.32),smoothstep(24.67,24.95,t),.76)
    if t>=28.05 and t<28.43:C.hand(hero,"Left",bench,Vector3(.78,.57,.32),1.-smoothstep(28.05,28.43,t),.76)
    shop.tool.rotation=Vector3(0.,clock*5.*repair,PI/2*w(t,27.75,36.85,.30)+(.19*sin(t*9)+.29)*lift)
    if t>37.85:shop.tool.rotation.z=.32*sin((t-37.85)*18)

func stage(t):
    var shot=camera.frame(t,cuts)
    if shot=="chase":
        var z=maxf(0.,t-37.48)*1.52
        camera.position.z+=z
        camera.look_at(Vector3(0,.95,z))
    var clock=t-clampf(t-STOP,0.,START-STOP)
    var press=w(t,13.71,14.03,.09)+w(t,28.77,29.09,.09)
    var dim=w(t,STOP,START+.09,.09)
    shop.switch_state(clock,press,dim)
    camera.environment.ambient_light_energy=.72-.23*dim
    camera.environment.ambient_light_color=Color("f5e5ff").lerp(Color("96cfff"),dim)
    flash.color=Color(.39,.71,1.,.07*dim)
    block_actors(t,clock)
    button(t,press)
    disguise(t)
    lunch(t)
    screwdriver(t,clock)
    if t>37.48:
        C.run(hero,t-37.48,.245,1.52)
        shop.frames.global_transform=C.head(hero,Vector3(0,.159,.152))
    if t>37.85:
        C.run(seller,t-37.85,.26,1.63,true)
        shop.tool.position=seller.a.s.to_global(seller.pos(seller.a,"RightHandMiddle1"))
    caption.position.y=40 if shot=="chase" else 1395
    caption.text=""
    for line in lines:
        if t>=line[0] and t<line[1]:
            caption.text=line[3]
            caption.modulate=Color.WHITE if line[2]=="H" else Color("ffda88")
            var fs=55
            while shop.FONT.get_string_size(caption.text,HORIZONTAL_ALIGNMENT_LEFT,-1,fs).x>880 and fs>32:fs-=2
            caption.add_theme_font_size_override("font_size",fs)
            break
    return shot

func audit(t,shot):
    seen[shot]=true
    var points={"driver":shop.tool.position,"frames":shop.frames.position}
    for actor in [hero,seller]:
        for bone in ["LeftHand","RightHand","Head","LeftFoot","RightFoot"]:
            points[str(actor.name)+bone]=actor.a.s.to_global(actor.pos(actor.a,bone))
    for key in points:
        if previous.has(key) and points[key].distance_to(previous[key])>.145:
            if not failed:push_error("Pose jump at %s %s"%[t,key])
            failed=true
    previous=points
    var cast=[]
    if shot in ["duo","wide","chase","eat","hero","wave"]:cast.append(hero)
    if shot in ["duo","wide","chase","work","wave","seller"]:cast.append(seller)
    for actor in cast:
        var p=C.head(actor,Vector3(0,.148,.088)).origin
        for offset in [Vector3.UP*.225,Vector3.DOWN*.18,camera.global_basis.x*.16,-camera.global_basis.x*.16]:
            var pixel=camera.unproject_position(p+offset)
            if not Rect2(12,30,1056,1380).has_point(pixel):
                if not failed:push_error("Framing %s %s %s"%[shot,t,pixel])
                failed=true
    if t>13.82 and t<28.84:
        var pose=[shop.swings[0].rotation,shop.hands[0][1].rotation]
        for n in ["Head","LeftHand","RightHand","Spine2"]:pose.append(seller.a.s.get_bone_global_pose(seller.a.id[n]))
        if still!=null and pose!=still:
            if not failed:push_error("Freeze drift at "+str(t))
            failed=true
        still=pose
    if not hero.valid or not seller.valid or not camera.global_transform.is_finite():failed=true

func run():
    var verify="--check" in OS.get_cmdline_user_args()
    var preview="--preview" in OS.get_cmdline_user_args()
    var folder=ProjectSettings.globalize_path("res://").path_join("../preview-frames" if preview else "../frames").simplify_path()
    if preview:total=10*FPS
    for n in total:
        var t=float(n)/FPS
        var shot=stage(t)
        if verify:
            audit(t,shot)
            if n%96==0:await get_tree().process_frame
        else:
            await RenderingServer.frame_post_draw
            var img=get_viewport().get_texture().get_image()
            if img.get_size()!=Vector2i(1080,1920) or img.save_png(folder+"/%05d.png"%n)!=OK:
                push_error("Frame write failed at "+str(n))
                get_tree().quit(1)
                return
            if n%48==0:print("Frame ",n," / ",total)
    if verify:
        print("Contact distances in metres ",peak," shots ",seen.size())
        if lines.size()!=14 or total!=1920 or peak.size()!=8 or seen.size()!=camera.lenses.size():failed=true
        for event in peak:
            if peak[event]>.015:
                push_error("Missed contact "+event)
                failed=true
    if not failed:print("EP02_OK ",total)
    get_tree().quit(1 if failed else 0)
