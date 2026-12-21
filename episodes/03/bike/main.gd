extends "res://art.gd"

var style
var cam
var bike
var kid
var sis
var hubs=[]
var pedals=[]
var track=[]
var args
var frame=-4
var rounded

func choose(a,b,c):
    return a if style=="A" else (b if style=="B" else c)

func bevel():
    var st=SurfaceTool.new()
    st.begin(Mesh.PRIMITIVE_TRIANGLES)
    var r=choose(.075,.13,.245)
    var cut=.5-r
    var samples=[-.5,-cut,cut,.5]
    if style=="C":samples=[-.5,-cut-r*.45,-cut,cut,cut+r*.45,.5]
    for normal in [Vector3.UP,Vector3.DOWN,Vector3.RIGHT,Vector3.LEFT,Vector3.FORWARD,Vector3.BACK]:
        var u=Vector3.UP if abs(normal.y)<.5 else Vector3.RIGHT
        var v=u.cross(normal)
        for i in samples.size()-1:
            for j in samples.size()-1:
                var ps=[]
                var ns=[]
                for k in [0,1,3,0,3,2]:
                    var p=normal*.5+u*samples[i+k%2]+v*samples[j+(k>>1)]
                    var q=p.clampf(-cut,cut)
                    ns.append((p-q).normalized())
                    ps.append(q+ns.back()*r)
                for k in 6:
                    st.set_normal((ps[2]-ps[0]).cross(ps[1]-ps[0]).normalized() if style=="B" else ns[k])
                    st.add_vertex(ps[k])
    return st.commit()

func obj(parent,p,size,c,kind="box",lit=0.):
    var o=super.obj(parent,p,size,c,kind,lit)
    if kind=="box":o.mesh=rounded
    return o

func lighting():
    var e=Environment.new()
    e.background_mode=Environment.BG_COLOR
    e.background_color=Color(choose("93daef","ffbd80","526594"))
    e.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
    e.ambient_light_color=Color(choose("ffeff4","ffdfeb","b6c9ff"))
    e.ambient_light_energy=choose(.59,.47,.46)
    e.tonemap_mode=Environment.TONE_MAPPER_FILMIC
    e.tonemap_exposure=1.17
    e.fog_enabled=true
    e.fog_light_color=Color(choose("fbdcb1","ffb273","938dc9"))
    e.fog_density=choose(.008,.017,.012)
    cam=Camera3D.new()
    add_child(cam)
    cam.environment=e
    cam.fov=48.
    var sun=DirectionalLight3D.new()
    add_child(sun)
    sun.rotation_degrees=Vector3(choose(-46,-23,-38),choose(32,62,-38),0)
    sun.light_color=Color(choose("fff0cd","ffaf61","a8c1ff"))
    sun.light_energy=choose(1.75,2.5,.87)
    sun.shadow_enabled=true
    sun.directional_shadow_max_distance=18
    sun.shadow_blur=1.7
    var edge=DirectionalLight3D.new()
    add_child(edge)
    edge.rotation_degrees=Vector3(-27,-145,0)
    edge.light_color=Color("ffbf76")
    edge.light_energy=choose(.65,1.1,1.38)
    if style=="C":light(bike,Vector3(.6,2.1,1.25),3.2,3.)

func light(g,p,power,radius):
    var l=OmniLight3D.new()
    g.add_child(l)
    l.position=p
    l.light_color=Color("ffb367")
    l.light_energy=power
    l.omni_range=radius

func ring(g,p,r,width,c):
    var m=TorusMesh.new()
    m.inner_radius=r-width
    m.outer_radius=r+width
    m.rings=48
    m.ring_segments=10
    var o=MeshInstance3D.new()
    g.add_child(o)
    o.position=p
    o.rotation.x=PI/2
    o.mesh=m
    o.material_override=material(c)

func cycle():
    bike=group(self)
    var paint="0aaea6"
    for x in [-.635,.635]:
        var hub=group(bike,Vector3(x,.343,0))
        hubs.append(hub)
        ring(hub,Vector3.ZERO,.306,.037,"20213a")
        ring(hub,Vector3.ZERO,.283,.021,"ffe5ae")
        ring(hub,Vector3.ZERO,.263,.011,paint)
        for k in 9:
            var d=Vector3(cos(k*PI/9),sin(k*PI/9),0)*.266
            rod(hub,-d,d,.006,"c3d0c4")
        cyl(hub,Vector3.ZERO,.08,.132,GOLD).rotation.x=PI/2
        for i in 12:
            var a=.42+i*.19
            var p=Vector3(x,.343,0)
            rod(bike,p+.37*Vector3(cos(a),sin(a),0),p+.37*Vector3(cos(a+.19),sin(a+.19),0),.041,paint)
    var axle=Vector3(.115,.34,0)
    var post=Vector3(.034,.756,0)
    var fork=Vector3(.523,.778,0)
    for ends in [[hubs[0].position,post],[axle,post],[axle,fork],[hubs[1].position,fork],[post,fork],[axle,hubs[0].position]]:
        rod(bike,ends[0],ends[1],.049,paint)
    box(bike,Vector3(.034,.775,0),Vector3(.26,.072,.24),"7d3634")
    box(bike,Vector3(-.58,.752,0),Vector3(.496,.08,.26),"ad4835")
    rod(bike,fork,Vector3(.516,1.085,0),.036,IVORY)
    rod(bike,Vector3(.516,1.085,-.288),Vector3(.516,1.085,.288),.029,INK)
    for side in [-1,1]:
        rod(bike,Vector3(-.635,.343,.073*side),Vector3(-.49,.738,.073*side),.023,INK)
        var crank=group(bike,axle)
        pedals.append(crank)
        rod(crank,Vector3.ZERO,Vector3(.123,0,.101*side),.022,GOLD)
        rod(crank,Vector3(.123,0,.097*side),Vector3(.123,0,.247*side),.031,DARK)
    ring(bike,axle,.102,.018,GOLD)
    var basket=group(bike,Vector3(.719,.897,0))
    for j in 5:box(basket,Vector3(0,.041*j,0),Vector3(.243+.013*j,.039,.35+.014*j),"c77637" if j%2 else "f2ac50")
    for k in 3:box(basket,Vector3((k-1)*.09,.085,.198),Vector3(.017,.208,.014),"ffdb87")
    for k in 11:
        var p=Vector3(.109*cos(8*k),.213+.044*sin(k*4),.132*sin(k))
        ball(basket,p,Vector3(.106,.13,.098),"30935f")
        blossom(basket,p+Vector3(0,.052,.024),.036,"fff3d1" if k%2 else "ff5066")
    kid=person(bike,"hero","ff8437","bc704b","35202d")
    sis=person(bike,"sis","ea4a60","ce845c","35202d")
    kid.root.scale=Vector3.ONE*.71
    sis.root.scale=Vector3.ONE*.84
    for a in [kid,sis]:
        for side in [-1,1]:
            ball(a.head,Vector3(.176*side,-.055,.245),Vector3(.085,.036,.012),"e87554")
            box(a.head,Vector3(.264*side,.103,.037),Vector3(.089,.221,.17),"35202d")
            if a==sis:ball(a.head,Vector3(side*.31,-.076,.04),Vector3.ONE*.053,GOLD)
        a.tag.scale=Vector3.ONE*.84
    for i in [-1,1]:
        ball(sis.head,Vector3(.184+i*.074,.305,.049),Vector3(.166,.122,.081),"ff4759").rotation.z=.42*i
    blossom(sis.body,Vector3(-.111,.284,.164),.037,"fff2ce")

func blossom(g,p,r,c):
    for i in 5:
        ball(g,p+r*Vector3(cos(i*1.257),sin(i*1.257),0),Vector3.ONE*r*1.31,c)
    ball(g,p+Vector3.BACK*r*.46,Vector3.ONE*r*1.33,GOLD)

func town():
    var wall=choose("f6ac72","cd7053","5361a1")
    var trim=choose("187d80","266164","273668")
    var leaf=choose("429359","627738","207069")
    var road=choose("b9a597","ab7565","555478")
    box(self,Vector3(0,-.11,0),Vector3(32,.211,10),road)
    box(self,Vector3(0,.048,-2.6),Vector3(28,.218,2.9),"ce9978")
    for i in range(-18,19):
        box(self,Vector3(i*.54,.084,-1.142),Vector3(.531,.18,.24),IVORY if i%2 else trim)
        for j in 5:
            box(self,Vector3(i*.54+.26*(j%2),0,j*.49-.744),Vector3(.533,.016,.478),[road,road,road,choose("c8b2a2","b67b65","5e5d82")].pick_random())
    for k in range(-2,3):
        var g=group(self,Vector3(k*4.55-1.43,0,-3.44))
        var bakery=k%2==0
        var cloth="e84c37" if bakery else "169f94"
        box(g,Vector3(0,3.68,-1.63),Vector3(4.55,7.6,3.24),wall if bakery else choose("ffdd9c","ecab64","8383ad"))
        for x in [-1.1,1.1]:
            box(g,Vector3(x,1.38,0),Vector3(2.1,2.57,.2),trim)
            for i in [-1,1]:
                box(g,Vector3(x+i*.464,1.44,.12),Vector3(.86,2.21,.096),"1a3244")
                for y in [.684,1.56,2.11]:
                    box(g,Vector3(x+i*.464,y,.175),Vector3(.917,.054,.072),WOOD)
                ball(g,Vector3(x+i*.464,1.893,.195),Vector3(.127,.162,.14),"ffd679",2.)
                rod(g,Vector3(x+i*.464,1.944,.195),Vector3(x+i*.464,2.55,.195),.019,INK)
            for y in [4.71,6.98]:
                box(g,Vector3(x,y,.04),Vector3(1.08,1.82,.16),IVORY)
                box(g,Vector3(x,y,.14),Vector3(.939,1.68,.086),"273550")
                for i in [-1,1]:
                    box(g,Vector3(x+i*.749,y,.13),Vector3(.421,1.65,.16),trim)
                    for j in 10:box(g,Vector3(x+i*.749,y-.644+.141*j,.205),Vector3(.364,.064,.063), "399a8a")
                box(g,Vector3(x,y-.946,.33),Vector3(2.134,.18,.963),IVORY)
                for j in 11:rod(g,Vector3(x-1+j*.2,y-.9,.767),Vector3(x-1+j*.2,y-.261,.767),.029,DARK)
                box(g,Vector3(x,y-.252,.765),Vector3(2.15,.074,.099),DARK)
                for j in 16:
                    var p=Vector3(x-.98+j*.129,y-.34+.107*sin(j*5.),.817)
                    ball(g,p,Vector3(.41,.316,.319),leaf if j%2 else "308360")
                    if j%3:blossom(g,p+Vector3(0,.026,.132),.086,"ec3876" if j%2 else "ff916b")
        box(g,Vector3(0,3.19,.16),Vector3(3.99,.699,.22),WOOD)
        box(g,Vector3(0,3.19,.29),Vector3(3.867,.612,.071),trim)
        label(g,Vector3(0,3.22,.339),"مخبز السعادة" if bakery else "عصير و قصب",.347,"fff3c9")
        for side in [-1,1]:
            box(g,Vector3(side*1.594,3.19,.34),Vector3(.231,.231,.04),GOLD).rotation.z=.785
        for i in 15:
            var x=(i-7)*.29
            var c=cloth if i%2 else IVORY
            box(g,Vector3(x,2.645,.569),Vector3(.294,.075,1.16),c).rotation.x=.307
            box(g,Vector3(x,2.394,1.09),Vector3(.293,.22,.08),c)
            ball(g,Vector3(x,2.298,1.09),Vector3(.29,.19,.08),c)
            if i%2:
                ball(g,Vector3(x,2.225,1.08),Vector3.ONE*.075,"ffe586",2.)
        for i in [-1,0,1]:
            var stall=group(g,Vector3(i*1.164,0,.815))
            for j in 5:
                box(stall,Vector3(0,.252+j*.136,0),Vector3(1.112,.123,.659),"a75232" if j%2 else "ba6635")
            for j in 12:
                var p=Vector3((j%6)*.157-.397,.962+.081*sin(j),.16 if j<6 else -.14)
                if bakery:
                    ball(stall,p,Vector3(.149,.538,.148),"f1a23d").rotation.z=-.26
                    for n in 3:box(stall,p+Vector3(.016*n,.062*n,.071),Vector3(.101,.022,.017),"ffde91").rotation.z=.29
                else:ball(stall,p,Vector3.ONE*.233,["ff9822","df4329","a9c444"][i+1])
        if style!="A":light(g,Vector3(0,1.839,1.436),2.1,3.12)
        var tree=group(g,Vector3(2.26,0,1.673))
        rod(tree,Vector3.ZERO,Vector3(.071,3.44,0),.206,"663333")
        for i in 24:
            var p=Vector3(randf_range(-1.,1.),randf_range(3.,3.86),randf_range(-.65,.65))
            var size=Vector3.ONE*randf_range(.48,.97)
            var c=[leaf,"2a7556","88ab47"].pick_random()
            if style=="A":box(tree,p,size,c).rotation.y=i*.51
            else:ball(tree,p,size,c)
        for i in 9:
            var p=Vector3(i*.506-2.277,3.36-.51*sin(i*PI/9),1.872)
            var end=Vector3(p.x+.506,3.36-.51*sin((i+1)*PI/9),1.872)
            rod(g,p,end,.012,INK)
            cyl(g,p-Vector3.UP*.049,.049,.103,INK)
            ball(g,p-Vector3.UP*.121,Vector3.ONE*.103,"ffe78b",2.6)

func pose(t):
    var x=(t-3.)*.786
    bike.position.x=x
    cam.position=Vector3(x+1.415,1.433,4.73)
    cam.look_at(Vector3(x,1.194,0))
    for h in hubs:h.rotation.z=-x/.343
    act(kid,t,Vector3(-.584,.366,0),.74,"sit","happy","100",-.49+.17*sin(t*2.),-.094)
    act(sis,t,Vector3(.046,.317,0),PI/2,"ride","happy","825,620",-1.02+.28*cos(t*1.93),-.045)
    for a in [kid,sis]:
        a.tag.rotation.y=.29-a.root.rotation.y
        a.tag.position.y+=.049
    kid.arms[0][0].rotation=Vector3(-.35,0,-2.18+.255*sin(7*t))
    kid.arms[0][1].rotation.x=-.32
    for i in 2:
        var arm=sis.arms[i]
        arm[0].rotation=Vector3(-1.074,0,0)
        arm[1].rotation.x=-.855
        var angle=-4.1*x+PI*i+.66
        pedals[i].rotation.z=angle
        var leg=sis.legs[i]
        leg[0].position.x=(2*i-1)*.202
        var foot=Vector3(.115+.123*cos(angle),.43+.123*sin(angle),(.17 if i==0 else -.17))
        var local=sis.body.to_local(bike.to_global(foot))-leg[0].position
        var bend=acos(clampf(local.length()/.636,0.,1.))
        leg[0].rotation.x=-atan2(local.z,-local.y)-bend
        leg[1].rotation.x=2*bend
        for j in [1,2]:
            var shoe=leg[1].get_child(j)
            shoe.rotation.x=-leg[0].rotation.x-leg[1].rotation.x
            shoe.position=Vector3(0,-.318,0)+shoe.basis*Vector3(0,0. if j==1 else -.061,.05)

func _ready():
    args=OS.get_cmdline_user_args()
    style=args[0]
    seed(125)
    rounded=bevel()
    if style=="B":
        var sphere=SphereMesh.new()
        sphere.radial_segments=7
        sphere.rings=4
        var st=SurfaceTool.new()
        st.create_from(sphere,0)
        st.deindex()
        st.generate_normals()
        shapes["ball"]=st.commit()
    cycle()
    lighting()
    town()
    pose(3.)

func _process(_delta):
    var count=int(args[3])
    if frame>=0:
        if args[4]=="0":
            var img=get_viewport().get_texture().get_image()
            var path=args[1].path_join("%04d.jpg"%frame)
            if img.save_jpg(path,.97)!=OK:
                get_tree().quit(1)
                return
        frame+=1
        if frame==count:
            get_tree().quit()
            return
    else:frame+=1
    pose(3. if count==1 else maxf(frame,0.)/float(args[2]))
