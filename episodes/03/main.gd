extends "res://town.gd"

const FPS=48
const SKIN="bc704b"
const HAIR="35202d"
var cam=Camera3D.new()
var env=Environment.new()
var key=DirectionalLight3D.new()
var hero
var sis
var bride
var keeper
var folks=[]
var crew=[]
var transfer
var caption=Label.new()
var titles=[]
var stage
var shot=0
var focus=[]
var seen={}
var failed=false
var guests=[]
var scale_ratio=1.
var twinkles=[]
var shots=0

func _ready():
    setup_town()
    hero=person(self,"hero","ff8437",SKIN,HAIR)
    seat(hero.chair)
    sis=person(street,"sis","ea4a60","ce845c",HAIR)
    bride=person(self,"bride","fff5de","ce845c",HAIR)
    seat(bride.chair)
    keeper=person(shore,"driver","2c9492","a65c3c","53382f")
    for i in 10:
        var color=["297795","da4761","627bd0","279c88",GOLD][i%5]
        var skin=["af593e","e1a172",SKIN][i%3]
        var hair=[HAIR,"553542","262239"][i%3]
        folks.append(person(street,"sis" if i%3==1 else "extra",color,skin,hair))
        if i<3:crew.append(person(boat,"driver" if i==0 else "extra",color,skin,hair))
        if i<6:guests.append(person(party,"sis" if i%3==1 else "extra",color,skin,hair))
    transfer=group(shore)
    for i in 15:
        twinkles.append(box(transfer,Vector3.ZERO,Vector3(.056,.056,.056),MINT,2.5))
    add_child(cam)
    cam.current=true
    cam.near=.035
    cam.far=74
    cam.environment=env
    env.background_mode=Environment.BG_COLOR
    env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color=Color("fff2e3")
    env.ambient_light_energy=.53
    env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
    add_child(key)
    key.rotation_degrees=Vector3(-43,-32,0)
    key.light_color=Color("ffe1ac")
    key.shadow_enabled=true
    key.shadow_bias=.06
    key.directional_shadow_max_distance=23
    var fill=DirectionalLight3D.new()
    add_child(fill)
    fill.rotation_degrees=Vector3(-29,144,0)
    fill.light_color=Color("a7dbff")
    fill.light_energy=.31
    titles=JSON.parse_string(FileAccess.get_file_as_string("res://captions.json"))
    add_child(caption)
    scale_ratio=get_viewport().get_visible_rect().size.x/1080.
    caption.scale=Vector2.ONE*scale_ratio
    caption.add_theme_font_override("font",FONT)
    caption.add_theme_constant_override("outline_size",15)
    caption.add_theme_color_override("font_outline_color",Color("121928"))
    caption.size=Vector2(1000,156)
    caption.position=Vector2(40,1430)*scale_ratio
    caption.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
    caption.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
    caption.text_direction=Control.TEXT_DIRECTION_RTL
    call_deferred("run")

func u(a,b,t):return smoothstep(a,b,t)
func gate(t,a,b,d=.26):return u(a,a+d,t)*(1.-u(b-d,b,t))
func follow(a,dy):return a.root.global_position+Vector3.UP*dy

func lens(id,goal,offset,fov,shift=Vector3.ZERO):
    shot=id
    cam.position=stage.global_position+goal+offset+shift
    cam.fov=fov
    cam.look_at(stage.global_position+goal)
func subject(id,a,height,offset,angle,pan=0.):
    lens(id,a.root.global_position-stage.global_position+Vector3.UP*height,offset,angle,Vector3(pan,0,0))
    focus.append(a)

func street_scene(t):
    var taxi=t>=12.8 and t<17.34
    var memory=t>=20. and t<30.
    var bus_x=lerpf(-5.,3.7,u(12.8,17.26,t))+6.*u(18.84,20.,t)
    tram.position=Vector3(bus_x,0,2.52)
    tram.visible=taxi
    var x=-3.46+(t-20.)*.68
    bike.position=Vector3(x,0,0)
    bike.visible=memory
    for item in sails:item.rotation.z=-t*2.06
    sis.root.visible=memory
    if memory:
        sis.root.scale=Vector3.ONE*.84
        act(sis,t,Vector3(x+.181,.272,0),1.21,"ride","happy","825,620",-.16-.68*gate(t,24.,26.))
        for i in 2:
            sis.legs[i][0].rotation.x+=.37*sin(6.1*t+PI*i)
            sis.legs[i][1].rotation.x+=.32*cos(6.1*t+PI*i)
    var home=t>=30.
    for i in folks.size():
        var a=folks[i]
        a.root.visible=not home and i!=0 and i!=1 and (t<17.34 or t>=20. or i==2)
        var n=t*(.75+.037*i)
        var px=fposmod(n+3.7*i,17.)-8.5
        act(a,t,Vector3(px,0,-1.37+.32*(i%3)),1.23,"walk","happy","",.1,0,i)
        if taxi and i>3:
            act(a,t,Vector3(bus_x+(i-6.5)*.837,.76,2.59),0,"sit","happy","",.11,0.,i)
    var a=folks[0]
    var b=folks[1]
    a.root.visible=t<2.75 or (t>=6.14 and t<12.8)
    b.root.visible=t<2.75 or (t>=6.14 and t<10.)
    var px=-.92+.77*minf(t,2.75)
    if t>=6.14:px=-1.88+.86*(minf(t,11.22)-6.14)
    var remaining=max(0,5-int((t-6.22))) if t>6.14 else 999999-int(t)
    var tag=str(remaining) if t>=6.14 else "999,99"+str(9-int(t))
    act(a,t,Vector3(px,0,.24),1.04 if t<11.23 else .46,"walk" if remaining>0 else "panic","happy" if t<10. else "shock",tag,-.36)
    act(b,t,Vector3(px+1.52,0,-.11),1.19,"walk","happy","1,999,99"+str(9-int(fmod(t,9.))),-.23)
    hero.root.visible=(t>=2.75 and t<6.14) or memory or home
    hero.root.scale=Vector3.ONE*(.71 if memory else 1.)
    if memory:
        act(hero,t,Vector3(x-.58,.316,.012),.91,"ride","happy" if t<27 else "sad","100",-.53)
    else:
        act(hero,t,Vector3(0,0,0),.18,"sit","sad" if t<32.3 else "happy","100",-.34+.73*u(31.4,33.,t),.27*gate(t,2.7,4.9)+.19*gate(t,29.9,31.7))
        if home:
            hero.arms[0][0].rotation.z=-.16-1.66*gate(t,34.,39.6,.76)
            hero.arms[0][1].rotation.x=-1.09
    if t<1.25:subject(1,a,1.41,Vector3(.43,.12,2.31),46.,-.18*t)
    elif t<2.75:subject(2,b,1.44,Vector3(.31,.09,2.34),45.,.22)
    elif t<4.44:subject(3,hero,1.338,Vector3(-.27,.11,2.22),44.,.25*u(2.75,4.4,t))
    elif t<6.14:subject(4,hero,1.04,Vector3(1.37,.39,3.02),44.)
    elif t<8.29:lens(5,a.root.position+Vector3.UP*.47,Vector3(.55,.26,2.54),42.)
    elif t<10:subject(6,a,1.48,Vector3(.71,.11,2.56),41.)
    elif t<11.55:subject(7,a,1.19,Vector3(.99,.02,3.28),46.)
    elif t<12.8:subject(8,a,1.62,Vector3(.33,.05,2.14),42.)
    elif t<15.68:lens(9,Vector3(bus_x,1.35,2.51),Vector3(2.72,1.53,6.4),53.,Vector3(-1.4*u(12.8,15.68,t),0,0))
    elif t<17.34:lens(10,Vector3(bus_x+.34,1.73,2.57),Vector3(.76,.04,2.79),44.)
    elif t<20:lens(11,Vector3(4.3,1.58,-1.61),Vector3(-.88,1.1,6.71),47.,Vector3(.83*u(17.34,20.,t),0,0))
    elif t<23.79:lens(12,Vector3(x,1.09,0),Vector3(1.35,.42,4.21),49.,Vector3(-1.33*u(20.,23.79,t),0,0))
    elif t<26.42:subject(13,sis,1.22,Vector3(.72,.12,2.18),44.)
    elif t<30:subject(14,hero,1.05,Vector3(-.26,.05,1.95),42.,.28*u(26.42,30.,t))
    elif t<32.14:subject(15,hero,1.39,Vector3(.51,0,2.25),42.)
    else:subject(16,hero,1.02,Vector3(-.67,.167,3.26),43.,.62*u(32.,35.,t))

func wedding_scene(t):
    for i in guests.size():
        var a=guests[i]
        var side=-1. if i%2==0 else 1.
        act(a,t,Vector3(side*(1.39+.66*(i/2)),.017,-.69+.21*(i%3)),-side*.63,"wave" if t>94. or t<40. else "idle","happy","",0.,0.,i)
    var dream=t<40.
    var sit=u(90.58,91.36,t)
    var spin=u(90.,91.56,t)
    var party_time=t>94.53
    var mode="dance" if party_time else "sit"
    act(hero,t,Vector3(-.55,.017,.26),.43+spin*TAU-.37*u(93.,95.,t),"wave" if dream else mode,"happy" if dream or t>93.47 else "sad","100" if dream else "0",.28,.23*gate(t,85.,89.))
    act(bride,t,Vector3(.55,.017,.25),-.52+.41*u(93.,95.,t),mode if t>91.36 else ("wave" if dream else "idle"),"happy" if t>88. or dream else "sad","",-.21)
    if not dream:
        hero.tag.visible=t<87.66
    if not dream and t<=91.36:
        bride.chair.visible=true
        bride.chair.position.z=-.57+.57*u(90.,91.36,t)
        bride.body.position.y-=.18*sit
    if not dream and t>91.36:bride.chair.position.z=0
    if t>=82.48 and t<90.:
        bride.arms[0][0].rotation.z=-1.38*gate(t,82.56,90.,.42)
    if t<40.:lens(17,Vector3(0,1.41,0),Vector3(.66-1.4*u(35.,40.,t),.31,4.53),47.)
    elif t<86.:lens(35,Vector3(.035,1.21,.2),Vector3(-.48,.17,4.38),46.)
    elif t<88.48:subject(36,hero,1.334,Vector3(.63,.06,2.11),45.)
    elif t<90.:subject(37,bride,1.524,Vector3(-.51,.07,1.9),43.)
    elif t<93.65:lens(38,Vector3(0,1.02,.2),Vector3(.31,1.11,4.08),45.)
    elif t<96.69:subject(39,bride,1.286,Vector3(-.35,.081,1.976),44.)
    else:lens(40,Vector3(0,1.15,.19),Vector3(-.49+.89*u(96.7,99.,t),.21,4.38+.66*u(96.7,99.,t)),46.)

func rescue(t):
    for i in drops.size():
        drops[i].position.x=2.84*sin(i*6.41+t*.49)
        drops[i].position.z=-10.+fposmod(i*.68+t*.81,21.)
    var loose=u(46.25,46.62,t)
    var z=-5.72+6.24*clampf((t-46.36)/32.,0.,1.)+7.83*u(78.48,84.,t)
    boat.position=Vector3(-1.44+1.44*u(46.38,53.,t),.042*sin(t*4.),z)
    boat.rotation.z=.016*sin(t*3.)+.097*sin((t-46.3)*8.)*gate(t,46.29,49.)
    ribbon.rotation.z=-loose*1.37
    ribbon.scale.x=1.-.48*loose
    var open=u(76.83,81.01,t)
    draw.rotation.z=.93*open
    pulley.rotation.z=-TAU*2.72*open
    for i in crew.size():
        var a=crew[i]
        act(a,t,Vector3(-.73+.73*i,.54,-.63),.1, "panic" if t>46.3 and t<81. else "wave","shock" if t<81. else "happy","",-.22,0.,i)
    var onboard=u(42.16,45.33,t)
    var driver=crew[0]
    driver.root.position.z=.219
    driver.root.position.x=-.76
    if t>49.2 and t<55.:
        driver.arms[0][0].rotation=Vector3(-.4,0,-2.14+.081*sin(t*12))
        driver.arms[0][1].rotation.x=-.13
    act(bride,t,Vector3(-3.67+2.33*onboard+boat.position.x+1.44,lerpf(.31,.553,onboard)+boat.position.y*onboard,z+.65),1.39*(1.-onboard)-.26, "walk" if t>42.16 and t<45.33 else ("panic" if t>46.3 and t<81. else "wave"),"happy" if t<46.3 or t>81. else "shock","",-.25)
    var climb=clampf((t-60.04)/4.32,0.,1.)
    var pass_steps=int(round(30.*u(72.98,74.62,t)))
    var left=maxi(0,100-int(round(70.*climb))-pass_steps)
    var hp=Vector3(-4.32,.306+1.8*climb,-3.1+6.14*climb)
    var moving=t>60.04 and t<64.36
    var walk_mode="run" if moving else ("idle" if t>=64.36 else "sit")
    var turning=.81*u(64.27,65.12,t)
    act(hero,t,hp,1.17*(1.-u(59.45,60.,t))+turning,walk_mode,"focus" if moving or t>70. else "shock",str(left),.21,.19*gate(t,70.88,74.16))
    if t>59.48 and t<=60.04:hero.body.position.y+=.18*u(59.48,60.,t)
    var remaining=maxi(0,pass_steps-int(round(30.*open)))
    act(keeper,t,Vector3(-3.54,2.112,3.08),-.83,"idle","happy" if t>80.5 else "sad",str(remaining),-.14)
    var give=gate(t,71.24,75.67,.69)
    hero.root.rotation.y=lerpf(turning,0.,give)
    hero.head.rotation.y+=.57*give
    keeper.head.rotation.y-=.57*give
    for pair in [[hero,1],[keeper,0]]:
        var actor=pair[0]
        var arm=actor.arms[pair[1]]
        arm[0].rotation.z=lerpf(arm[0].rotation.z,(pair[1]*2-1)*.024,give)
        arm[0].rotation.x=lerpf(arm[0].rotation.x,-.79,give)
        arm[1].rotation.x=lerpf(arm[1].rotation.x,-.82,give)
    var effort=gate(t,75.73,81.55,.55)
    keeper.root.position.x+=effort*.26
    keeper.root.rotation.y=lerpf(-.83*(1.-give),.21,effort)
    for i in 2:
        var arm=keeper.arms[i]
        arm[0].rotation.x-=effort*(1.46+.63*sin(PI*i+pulley.rotation.z))
        arm[0].rotation.z+=effort*.34*cos(PI*i+pulley.rotation.z)
    transfer.visible=t>72.56 and t<75.1
    var first=hero.arms[1][2].global_position
    var last=keeper.arms[0][2].global_position
    for i in twinkles.size():
        var f=fposmod((t-72.57)*1.96+i*.071,1.)
        twinkles[i].global_position=first.lerp(last,f)+Vector3(.02*sin(i),.137*sin(f*PI),.029*cos(i))
        twinkles[i].rotation.z=t*4.+i
    if t<42.38:lens(18,Vector3(-2.39,1.58,-5.38),Vector3(3.52,2.48,6.32),48.,Vector3(-1.65*u(40.,42.38,t),0,0))
    elif t<45.79:subject(19,bride,1.04,Vector3(.86,.35,3.91),43.)
    elif t<47.31:lens(20,Vector3(-3.01,.46,-5.73),Vector3(.12,.73,1.72),43.)
    elif t<49.99:subject(21,bride,1.36,Vector3(-.62,.32,2.54),46.)
    elif t<52.37:lens(22,Vector3(0,1.17,.04),Vector3(.5,7.48,11.45),62.)
    elif t<54.87:subject(23,crew[0],1.26,Vector3(-1.59,.22,2.38),43.)
    elif t<56.64:lens(24,Vector3(-3.86,2.01,2.71),Vector3(2.88,.89,5.43),48.)
    elif t<60.:subject(25,keeper,1.431,Vector3(-.45,.13,2.67-.51*u(56.64,60.,t)),46.)
    elif t<61.96:subject(26,hero,1.027,Vector3(1.77,.27,2.88),52.)
    elif t<64.26:subject(27,hero,1.19,Vector3(2.21,.67,2.95),44.)
    elif t<66.36:subject(28,hero,1.44,Vector3(.42,.16,2.54),46.)
    elif t<69.97:subject(29,keeper,1.37,Vector3(-.23,.27,2.93),46.)
    elif t<71.75:subject(30,bride,1.28,Vector3(.66,.14,2.98),43.)
    elif t<75.41:lens(31,Vector3(-3.94,3.49,3.06),Vector3(.45,.49,3.39-.20*u(72.,75.,t)),47.)
    elif t<77.69:subject(32,hero,1.473,Vector3(.55,.04,2.54),46.)
    elif t<79.96:lens(33,Vector3(-2.96,3.13,3.14),Vector3(-.16,1.54,5.74),49.)
    else:lens(34,Vector3(-.27,1.44,z),Vector3(1.27,1.64,6.58),48.,Vector3(-1.54*u(80.,84.,t),0.,0.))

func place(a,parent):
    if a.root.get_parent()!=parent:a.root.reparent(parent,false)
    a.root.visible=true
    a.root.scale=Vector3.ONE

func sample(t):
    focus.clear()
    var night=t>=82.38 or (t>=35. and t<40.)
    var sea=t>=40. and t<82.38
    stage=party if night else (shore if sea else street)
    street.visible=stage==street
    shore.visible=sea
    party.visible=night
    env.background_color=Color("412655" if night else ("f6b390" if sea else "73cce5"))
    env.ambient_light_color=Color("f7d4ec" if night else "fff4ef")
    key.light_energy=.59 if night else .71
    place(hero,stage)
    place(bride,stage)
    bride.root.visible=night or sea
    for i in winds.size():winds[i].rotation.x=.27*sin(t*3.+i*.64)
    if night:wedding_scene(t)
    elif sea:rescue(t)
    else:street_scene(t)
    var actors=[hero,bride,sis,keeper]+folks
    for a in actors:
        if a.root.is_visible_in_tree() and a.tag.visible:
            var toward=cam.global_position-a.tag.global_position
            a.tag.global_rotation=Vector3(0,atan2(toward.x,toward.z),0)
    caption.position.y=(1320 if shot==31 else 1430)*scale_ratio
    caption.text=""
    for line in titles:
        if t>=line[0] and t<line[1]:
            caption.text=line[2]
            var size=65
            while FONT.get_string_size(caption.text,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x>895 and size>32:size-=2
            caption.add_theme_font_size_override("font_size",size)
            caption.modulate=Color("ffda6a" if line.size()>3 else "ffffff")
            break

func run():
    var args=OS.get_cmdline_user_args()
    var check="--check" in args
    var proof="--stills" in args
    var count=FPS*(12 if "--preview" in args else 99)
    var folder=ProjectSettings.globalize_path("res://").path_join("../frames").simplify_path()
    var bad={}
    var samples=[.58,1.75,4.06,5.23,7.14,9.08,10.88,12.11,14.24,16.52,18.29,22.51,25.25,28.5,31.12,34.13,37.13,41.22,44.18,46.69,48.32,51.35,53.32,55.62,58.93,61.07,63.05,65.14,68.15,70.75,73.74,76.44,79.67,81.16,84.39,87.42,89.37,91.74,94.96,98.16]
    for i in count:
        var t=i/float(FPS)
        sample(t)
        if check:
            for a in focus:
                var uv=cam.unproject_position(a.head.global_position)/get_viewport().get_visible_rect().size
                if not Rect2(.08,.066,.84,.78).has_point(uv) and not bad.has(shot):bad[shot]=[t,uv]
            if not cam.global_transform.is_finite():failed=true
            if i%90==0:await get_tree().process_frame
        elif not proof or (not seen.has(shot) and t>=samples[shot-1]):
            await RenderingServer.frame_post_draw
            var img=get_viewport().get_texture().get_image()
            if proof:
                img.resize(432,768,Image.INTERPOLATE_LANCZOS)
                if img.save_jpg(folder+"/still%02d.jpg"%shot,.91)!=OK:
                    get_tree().quit(1)
                    return
                seen[shot]=true
                continue
            var name="%05d.png"%i
            if img.get_size()!=Vector2i(1080,1920) or img.save_png(folder+"/"+name)!=OK:
                push_error("Frame capture failed "+name)
                get_tree().quit(1)
                return
            if i%96==0:print("Frame ",i," / ",count)
        if not proof:seen[shot]=true
    if check:
        print("Shots ",seen.size()," Framing ",bad)
        if seen.size()!=40 or bad.size()>0 or failed:
            get_tree().quit(1)
            return
        print("HUNDRED_OK ",count)
    get_tree().quit()
