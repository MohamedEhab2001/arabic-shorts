extends Node3D
const FONT=preload("res://NotoSansArabic-Bold.ttf")
var cache={}
var shapes={}
var lists={}
const INK="20243c"
const GOLD="ffb53e"
const MINT="42ebce"
const IVORY="fff1ce"
const DARK="112437"
const WOOD="9e5140"

func group(parent,p=Vector3.ZERO):
    var g=Node3D.new()
    parent.add_child(g)
    g.position=p
    return g

func material(c,lit=0.):
    var key=c+str(lit)
    if not cache.has(key):
        var m=StandardMaterial3D.new()
        m.albedo_color=Color(c)
        m.roughness=.84
        m.specular_mode=BaseMaterial3D.SPECULAR_DISABLED
        if lit>0.:
            m.emission_enabled=true
            m.emission=Color(c)
            m.emission_energy_multiplier=lit
        cache[key]=m
    return cache[key]

func obj(parent,p,size,c,kind="box",lit=0.):
    if not shapes.has(kind):
        var m
        if kind=="ball":
            m=SphereMesh.new()
            m.radial_segments=16
            m.rings=9
            m.radius=.5
            m.height=1.
        elif kind=="drum":
            m=CylinderMesh.new()
            m.radial_segments=20
            m.height=1.
            m.top_radius=.5
            m.bottom_radius=.5
        else:m=BoxMesh.new()
        shapes[kind]=m
    var o=MeshInstance3D.new()
    o.mesh=shapes[kind]
    o.material_override=material(c,lit)
    parent.add_child(o)
    o.position=p
    o.scale=size
    return o

func box(g,p,s,c,l=0.):return obj(g,p,s,c,"box",l)
func ball(g,p,s,c,l=0.):return obj(g,p,s,c,"ball",l)
func cyl(g,p,d,h,c,l=0.):return obj(g,p,Vector3(d,h,d),c,"drum",l)
func rod(g,a,b,d,c):
    var p=cyl(g,(a+b)*.5,d,a.distance_to(b),c)
    p.quaternion=Quaternion(Vector3.UP,(b-a).normalized())
    return p

func label(g,p,txt,size,c):
    var l=Label3D.new()
    l.font=FONT
    l.font_size=72
    l.pixel_size=size/72.
    l.outline_size=0
    l.modulate=Color(c)
    l.text=txt
    g.add_child(l)
    l.position=p
    return l

func wheel(g,p,d):
    var hub=group(g,p)
    for item in [[d,.096,INK],[d*.79,.099,"58979b"],[d*.46,.103,IVORY],[d*.2,.109,GOLD]]:
        cyl(hub,Vector3.ZERO,item[0],item[1],item[2]).rotation.x=PI/2
    box(hub,Vector3(0,0,.056),Vector3(.035,d*.75,.01),INK)
    return hub

func seat(g):
    box(g,Vector3(0,.48,0),Vector3(.60,.11,.53),"207080")
    box(g,Vector3(0,.78,-.24),Vector3(.62,.63,.11),"225068")
    for side in [-1,1]:
        var w=wheel(g,Vector3(side*.354,.31,-.035),.61)
        w.rotation.y=side*PI/2
        rod(g,Vector3(side*.29,.31,-.05),Vector3(side*.29,.92,-.24),.048,INK)
        var small=wheel(g,Vector3(.27*side,.112,.39),.205)
        small.rotation.y=PI/2
        rod(g,Vector3(.27*side,.11,.39),Vector3(side*.26,.47,.16),.05,INK)
    box(g,Vector3(0,.086,.55),Vector3(.49,.055,.22),INK)

func person(parent,style,shirt,skin,hair):
    var a={}
    var g=group(parent)
    a.root=g
    a.style=style
    a.body=group(g,Vector3(0,.81,0))
    var b=a.body
    var bride=style=="bride"
    box(b,Vector3(0,.185,0),Vector3(.46,.51,.32),shirt)
    box(b,Vector3(0,-.018,0),Vector3(.465,.074,.327),INK if not bride else GOLD)
    if style=="hero":
        box(b,Vector3(0,.265,.163),Vector3(.115,.337,.018),IVORY)
        box(b,Vector3(.138,.24,.18),Vector3(.078,.078,.014),DARK).rotation.z=.785
        box(b,Vector3(.138,.24,.193),Vector3(.043,.043,.014),MINT,.38).rotation.z=.785
        ball(b,Vector3(0,.386,-.125),Vector3(.59,.235,.364),"e75b2d")
    if bride:
        var skirt=cyl(b,Vector3(0,-.297,0),.70,.56,shirt)
        skirt.mesh=skirt.mesh.duplicate()
        skirt.mesh.top_radius=.32
        a.skirt=skirt
    a.arms=[]
    a.legs=[]
    for side in [-1.,1.]:
        var leg=group(b,Vector3(side*.132,-.06,0))
        box(leg,Vector3(0,-.157,0),Vector3(.211,.324,.236),INK)
        var knee=group(leg,Vector3(0,-.318,0))
        box(knee,Vector3(0,-.154,0),Vector3(.192,.317,.21),"263d57")
        box(knee,Vector3(0,-.318,.047),Vector3(.218,.133,.32),shirt if style=="hero" else DARK)
        box(knee,Vector3(0,-.379,.053),Vector3(.225,.047,.324),IVORY)
        a.legs.append([leg,knee])
        var arm=group(b,Vector3(side*.305,.35,0))
        box(arm,Vector3(0,-.135,0),Vector3(.176,.306,.256),shirt)
        var elbow=group(arm,Vector3(0,-.282,0))
        box(elbow,Vector3(0,-.104,0),Vector3(.159,.237,.209),shirt)
        var wrist=group(elbow,Vector3(0,-.244,0))
        box(wrist,Vector3.ZERO,Vector3(.164,.082,.188),DARK)
        box(wrist,Vector3(0,0,.10),Vector3(.117,.052,.014),MINT,.84)
        box(wrist,Vector3(0,-.112,0),Vector3(.156,.168,.174),skin)
        a.arms.append([arm,elbow,wrist])
    a.head=group(b,Vector3(0,.682,.018))
    var h=a.head
    box(h,Vector3.ZERO,Vector3(.562,.508,.49),skin)
    box(h,Vector3(0,.004,0),Vector3(.584,.464,.465),skin)
    box(h,Vector3(0,.17,-.13),Vector3(.614,.341,.323),hair)
    box(h,Vector3(0,.245,0),Vector3(.631,.135,.557),hair)
    if style=="hero":
        for i in 6:
            var k=box(h,Vector3(-.256+i*.094,.27+.051*sin(i*.77),.169),Vector3(.141,.20,.23),hair if i%2==0 else "4c2931")
            k.rotation.z=-.28+.12*sin(i)
        box(h,Vector3(-.186,.20,.279),Vector3(.099,.037,.025),MINT)
    elif style=="driver":
        box(h,Vector3(0,.242,.096),Vector3(.66,.132,.57),"147a79")
        box(h,Vector3(0,.19,.302),Vector3(.555,.046,.203),GOLD)
        for i in [-1,1]:box(h,Vector3(i*.074,-.075,.263),Vector3(.164,.061,.041),hair).rotation.z=-i*.18
    elif style in ["bride","sis"]:
        ball(h,Vector3(.19,.327,-.114),Vector3(.306,.31,.311),hair)
        box(h,Vector3(-.226,.149,.233),Vector3(.142,.167,.104),hair).rotation.z=-.44
        if bride:
            box(h,Vector3(0,.013,-.295),Vector3(.663,.698,.072),"fffaf3")
            for i in range(-2,3):
                box(h,Vector3(.101*i,.309-.012*abs(i),.182),Vector3(.068,.103,.058),GOLD).rotation.z=.77
    a.eyes=[]
    for side in [-1,1]:
        ball(h,Vector3(side*.289,-.001,0),Vector3(.113,.149,.125),skin)
        var eye=group(h,Vector3(side*.121,.025,.249))
        ball(eye,Vector3.ZERO,Vector3(.071,.112,.033),"171525")
        ball(eye,Vector3(.01,.023,.016),Vector3(.022,.025,.008),"fffaff",.48)
        var brow=box(h,Vector3(.126*side,.129,.257),Vector3(.105,.024,.017),"35202b")
        a.eyes.append([eye,brow])
        if style=="bride":ball(h,Vector3(.305*side,-.086,.04),Vector3(.054,.069,.05),GOLD)
    a.mouth=ball(h,Vector3(0,-.118,.249),Vector3(.113,.042,.023),"471e2b")
    a.smile=box(h,Vector3(0,-.101,.263),Vector3(.104,.029,.008),IVORY)
    a.tag=group(g,Vector3(0,2.09,0))
    a.panel=box(a.tag,Vector3.ZERO,Vector3(.80,.226,.03),DARK)
    a.strip=box(a.tag,Vector3(0,-.107,.021),Vector3(.76,.02,.009),MINT,.7)
    a.num=label(a.tag,Vector3(0,.014,.022),"100",.145,MINT)
    a.chair=group(g)
    return a

func act(a,t,p,yaw,mode,mood,value="",look=0.,pitch=0.,seed=0.):
    var g=a.root
    g.position=p
    g.rotation.y=yaw
    var run=mode=="run"
    var walk=run or mode=="walk"
    var seated=mode in ["ride","sit","dance"]
    var dance=mode=="dance"
    var phase=t*(14.2 if run else 8.4)+seed
    var sway=sin(phase)
    var b=a.body
    b.position.y=(.634 if seated else .816)+(.065*abs(sway) if walk else (.033*cos(t*9.) if dance else .006*sin(3*t+seed)))
    b.rotation=Vector3(.21 if run else .015,.115*sway if walk else 0.,.17*sin(t*4.8+seed) if dance else (.042*sway if walk else 0.))
    a.head.rotation=Vector3(pitch+.032*sin(t*4.+seed),look,.128*sin(t*4.8+seed) if dance else -.032*sway)
    if a.has("skirt"):
        a.skirt.rotation.x=-1.23 if seated else 0.
        a.skirt.position=Vector3(0,-.18,.216) if seated else Vector3(0,-.297,0)
    for i in 2:
        var sign_x=i*2-1
        var q=sign_x*sway
        var leg=a.legs[i]
        leg[0].rotation.x=-1.5 if seated else ((.75 if run else .51)*q if walk else 0.)
        leg[1].rotation.x=1.51 if seated else ((1.31 if run else .62)*maxf(0.,sign_x*cos(phase)) if walk else 0.)
        var arm=a.arms[i]
        arm[0].rotation=Vector3(-q*(.82 if run else .39) if walk else .055*sin(t*3.+i),0,sign_x*.104)
        arm[1].rotation=Vector3(-1.08 if run else -.24,0,0)
        if seated:
            arm[0].rotation.x=-.62
            arm[1].rotation.x=-.94
        if mode=="ride":arm[0].rotation.x=-1.14
        if mode=="wave" or dance or mode=="panic":
            arm[0].rotation.z=sign_x*(1.76+.38*sin(t*7.+i+seed))
            arm[0].rotation.x=-.44
            arm[1].rotation.x=-1.23
        var eye=a.eyes[i]
        eye[0].scale.y=.09 if fposmod(t+seed,3.23)<.096 else (1.21 if mood=="shock" else 1.)
        eye[0].position.x=.121*sign_x+.022*sin(look*2.)
        eye[1].rotation.z=sign_x*(-.34 if mood=="sad" else (.33 if mood=="focus" else .035))
        eye[1].position.y=.156 if mood=="shock" else .124
    a.smile.visible=mood=="happy"
    a.mouth.scale=Vector3(.129,.13 if mood=="shock" else (.082 if mood=="happy" else .026),.024)
    a.tag.visible=value!=""
    a.tag.position.y=b.position.y+1.285
    a.num.text=value
    var c="ff5858" if value=="0" else (GOLD if value.length()<4 else MINT)
    a.num.modulate=Color(c)
    a.strip.material_override=material(c,.73)
    a.tag.rotation.y=-yaw
    a.chair.visible=mode in ["sit","dance"]
