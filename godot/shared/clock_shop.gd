extends Node3D

const FONT=preload("res://NotoSansArabic-Bold.ttf")
const BRASS="e7a24c"
const OAK="663337"
const DARK="251828"
const AQUA="61f5df"
var hands=[]
var swings=[]
var clock
var phone
var status
var digits
var ring
var active_mat
var missed_mat
var ledger
var marks=[]
var sparks=[]
var magic=OmniLight3D.new()
var mats={}

func piece(parent,mesh,p,color,glow=0.):
    var obj=MeshInstance3D.new()
    parent.add_child(obj)
    obj.mesh=mesh
    obj.position=p
    var key=color+str(glow)
    if not mats.has(key):
        var m=StandardMaterial3D.new()
        m.albedo_color=Color(color)
        m.roughness=.63
        m.diffuse_mode=BaseMaterial3D.DIFFUSE_TOON
        if glow>0:
            m.emission_enabled=true
            m.emission=Color(color)
            m.emission_energy_multiplier=glow
        mats[key]=m
    obj.material_override=mats[key]
    return obj

func box(parent,p,size,c,g=0.):
    var m=BoxMesh.new()
    m.size=size
    return piece(parent,m,p,c,g)

func disk(parent,p,r,d,c,g=0.):
    var m=CylinderMesh.new()
    m.top_radius=r
    m.bottom_radius=r
    m.height=d
    m.radial_segments=48
    var obj=piece(parent,m,p,c,g)
    obj.rotation.x=PI/2
    return obj

func group(parent,p):
    var obj=Node3D.new()
    parent.add_child(obj)
    obj.position=p
    return obj

func label(parent,p,text,size,color):
    var l=Label3D.new()
    parent.add_child(l)
    l.position=p
    l.font=FONT
    l.font_size=90
    l.pixel_size=size/90.
    l.modulate=Color(color)
    l.outline_size=0
    l.text=text
    return l

func dial(parent,p,r,idx):
    var base=group(parent,p)
    base.scale=Vector3.ONE*r
    var special=idx==0
    disk(base,Vector3.ZERO,1.11,.29,DARK)
    disk(base,Vector3(0,0,.13),1.05,.12,BRASS)
    disk(base,Vector3(0,0,.2),.95,.055,"123341" if special else "f4d6a5")
    var ink=AQUA if special else DARK
    for i in (60 if special else 12):
        var angle=i*TAU/(60. if special else 12.)
        var major=not special or i%5==0
        var mark=box(base,Vector3(.835*sin(angle),.835*cos(angle),.25),Vector3(.048 if major else .015,.15 if major else .052,.03),ink,.8 if special else 0.)
        mark.rotation.z=-angle
    if special:
        for i in range(1,13):
            label(base,Vector3(.65*sin(i*PI/6),.65*cos(i*PI/6),.269),str(i),.15,"fff1af")
    var pair=[]
    for i in 2:
        var pivot=group(base,Vector3(0,0,.29+.04*i))
        var length=.48+.3*i
        box(pivot,Vector3(0,length*.42,0),Vector3(.066-.03*i,length,.026),ink if i==0 else "f45538",.68 if special else 0.)
        pair.append(pivot)
    disk(base,Vector3(0,0,.36),.092,.04,BRASS)
    hands.append(pair)
    return base

func _ready():
    box(self,Vector3(0,-.07,0),Vector3(12,.14,9),"613438")
    box(self,Vector3(0,2,-2),Vector3(10,5,.14),"12404b")
    for i in range(-9,10):
        box(self,Vector3(i*.52,2,-1.91),Vector3(.027,4,.03),"22545b")
    for y in [.6,1.23,2.73,3.68]:
        box(self,Vector3(0,y,-1.78),Vector3(9,.08,.37),OAK)
        box(self,Vector3(0,y+.025,-1.585),Vector3(9,.018,.027),BRASS)
    for i in range(-5,6):
        var x=i*.785
        var r=.246+.042*cos(i*3.)
        box(self,Vector3(x,1.95,-1.77),Vector3(.46,1.24,.19),OAK)
        box(self,Vector3(x,1.84,-1.655),Vector3(.36,.97,.06),DARK)
        var pivot=group(self,Vector3(x,2.24,-1.58))
        box(pivot,Vector3(0,-.39,0),Vector3(.015,.78,.019),BRASS)
        disk(pivot,Vector3(0,-.78,0),.089,.036,BRASS)
        swings.append(pivot)
        dial(self,Vector3(x,2.35,-1.49),r,i+6)
        dial(self,Vector3(x+.23,3.15,-1.60),.32,i+17)
        for j in 3:
            var height=.27+.18*abs(sin(i+j))
            box(self,Vector3(x+j*.15-.13,.65+height/2,-1.69),Vector3(.134,height,.195),["ac4836","2e6972","c97c37"][j])
            box(self,Vector3(x+j*.15-.13,.74,-1.587),Vector3(.124,.025,.012),BRASS)
    for side in [-1,1]:
        var wall=group(self,Vector3(3.1*side,0,0))
        wall.rotation.y=-side*PI/2
        box(wall,Vector3(0,1.8,0),Vector3(5,4,.1),OAK)
        for i in range(-2,3):
            box(wall,Vector3(i*.89,1.85,.07),Vector3(.78,2.62,.05),"ffbf76",.63)
            for y in [.8,1.44,2.48,2.92]:
                box(wall,Vector3(i*.89,y,.11),Vector3(.79,.043,.07),DARK)
            box(wall,Vector3(i*.89,1.84,.12),Vector3(.04,2.7,.04),DARK)
        for x in [.49,1.68]:
            var lamp=group(self,Vector3(x*side,2.36+.20*x,-.99))
            box(lamp,Vector3(0,.67,0),Vector3(.016,1.3,.016),BRASS)
            box(lamp,Vector3.ZERO,Vector3(.15,.29,.15),"ffbb62",2.3)
            for h in [-.154,.154]:
                box(lamp,Vector3(0,h,0),Vector3(.2,.038,.2),BRASS)
    box(self,Vector3(0,.46,0),Vector3(.43,.92,1.52),OAK)
    for y in [.12,.74,.90]:
        box(self,Vector3(0,y,0),Vector3(.48,.033,1.58),BRASS)
    for i in range(3):
        box(self,Vector3(0,.28+.157*i,.773),Vector3(.111,.111,.02),BRASS).rotation.z=PI/4
    box(self,Vector3(0,.947,0),Vector3(.51,.064,1.62),DARK)
    box(self,Vector3(0,.984,0),Vector3(.45,.012,1.52),"25625e")
    box(self,Vector3(0,1.04,-.26),Vector3(.31,.10,.13),BRASS)
    clock=dial(self,Vector3(0,1.245,-.26),.181,0)
    phone=group(self,Vector3(-.098,1.096,.155))
    phone.rotation.x=-.33
    box(phone,Vector3.ZERO,Vector3(.102,.201,.014),"aab8bf")
    box(phone,Vector3(0,0,.008),Vector3(.099,.198,.006),"101b30")
    digits=label(phone,Vector3(0,.076,.012),"09:05",.012,"ffffff")
    disk(phone,Vector3(0,.044,.013),.018,.002,"285366")
    label(phone,Vector3(0,.045,.016),"HR",.013,AQUA)
    label(phone,Vector3(0,.007,.012),"الشغل",.015,"ffebc5")
    status=label(phone,Vector3(0,-.024,.012),"",.009,"ffffff")
    ring=disk(phone,Vector3(0,-.064,.013),.011,.002,"ea5146",.7)
    missed_mat=ring.material_override
    active_mat=missed_mat.duplicate()
    active_mat.albedo_color=Color(AQUA)
    active_mat.emission=Color(AQUA)
    box(self,Vector3(-.098,1.002,.125),Vector3(.13,.025,.114),BRASS)
    ledger=group(self,Vector3(.012,1.083,.512))
    ledger.rotation.x=-.7
    box(ledger,Vector3.ZERO,Vector3(.233,.203,.021),OAK)
    box(ledger,Vector3(0,0,.012),Vector3(.211,.184,.006),"ffe3ab")
    label(ledger,Vector3(0,.057,.016),"حساب هوبا",.022,DARK)
    label(ledger,Vector3(0,-.055,.016),"٥ دقايق × ٧",.022,"a62320")
    for i in 7:
        marks.append(box(ledger,Vector3((i-3)*.024,0,.019),Vector3(.007,.041,.003),"b63324"))
        marks[-1].rotation.z=-.23
    add_child(magic)
    magic.position=Vector3(0,1.37,.07)
    magic.light_color=Color(AQUA)
    magic.omni_range=2.12
    for i in 54:
        sparks.append(box(self,Vector3.ZERO,Vector3(.01,.01,.01),BRASS,1.8))

func animate(t,minutes,power,calling,readout,shown):
    for i in hands.size():
        var offset=0 if i==hands.size()-1 else 59*i
        hands[i][0].rotation.z=-(minutes+offset)*TAU/720.
        hands[i][1].rotation.z=-(minutes+offset)*TAU/60.
    for i in swings.size(): swings[i].rotation.z=.22*sin(t*4.5+i)
    magic.light_energy=power*2.6
    phone.position.x=-.098+(.002*sin(88*t) if calling else 0.)
    digits.text=readout
    status.text="مكالمة واردة" if calling else "مكالمة فائتة"
    ring.material_override=active_mat if calling else missed_mat
    for i in 7: marks[i].visible=i<shown
    for i in sparks.size():
        var angle=i*2.4+t*(.32+power)
        var r=.26+.033*(i%25)
        sparks[i].position=Vector3(r*cos(angle),.87+fposmod(i*.37+t*.083,1.46),-.4+r*sin(angle))
        sparks[i].scale=Vector3.ONE*(.27+power*.77)
