extends "res://district.gd"

const HAIR="35202d"
const TEAL="14787b"
const RED="de4550"
const BRASS="d88439"
var cut
var caption=Label.new()
var sets={}
var props=[]
var cast={}
var walkers=[]
var tyres=[]
var motes=[]
var smoke=[]
var prizes=[]
var ticks=[]
var cup
var paper
var bus
var door
var boxlid
var parcel
var board
var kettle
var lamp
var price
var jar
var cracks
var phone
var nozzle
var glitter
var tear
var tear2
var h
var d
var b
var z
var current=""
var now=0.
var cue=0

var sample_ids={}
var keylight
var token_piece
var ballprop
var packet
var ticker
var clerk
var school
var heart
var desk
var rope

func prop():
    var g=group(self)
    props.append(g)
    return g

func base_set(id,wall,floor_color):
    var g=group(self)
    sets[id]=g
    box(g,Vector3(0,-.11,0),Vector3(16,.22,14),floor_color)
    box(g,Vector3(0,2,-2.5),Vector3(16,5,.2),wall)
    for i in range(-8,9):
        box(g,Vector3(i*.74,.537,-2.36),Vector3(.72,1.08,.085),floor_color)
        box(g,Vector3(i*.74,.01,0),Vector3(.73,.026,8),floor_color)
    box(g,Vector3(0,1.112,-2.28),Vector3(14,.08,.1),BRASS)
    return g

func plaque(g,p,w,title,size,c=TEAL):
    var signboard=group(g,p)
    box(signboard,Vector3.ZERO,Vector3(w,size*2.16,.118),BRASS)
    box(signboard,Vector3(0,0,.069),Vector3(w-.064,size*1.94,.04),c)
    label(signboard,Vector3(0,.009,.103),title,size,IVORY)
    return signboard

func mug(g,p):
    var m=group(g,p)
    cyl(m,Vector3.ZERO,.138,.162,"bb5323")
    cyl(m,Vector3(0,.08,0),.14,.018,"692832")
    cyl(m,Vector3(0,-.084,0),.196,.024,IVORY)
    ring(m,Vector3(.082,.013,0),.041,.011,GOLD)
    return m

func window(g,p):
    var w=group(g,p)
    box(w,Vector3.ZERO,Vector3(1.72,2.04,.13),WOOD)
    for i in [-1,1]:
        for j in [-1,1]:box(w,Vector3(i*.4,j*.468,.08),Vector3(.739,.88,.04),"84cbdf",.22)
        for j in 4:
            ball(w,Vector3(i*(.85-.07*j),.16,.153),Vector3(.21,2.34,.17),RED if j%2 else "bb304a")
        box(w,Vector3(.75*i,-.187,.23),Vector3(.46,.108,.081),GOLD)
    box(w,Vector3(0,1.16,.08),Vector3(2.46,.118,.2),GOLD)

func vehicle():
    bus=prop()
    box(bus,Vector3(0,.887,0),Vector3(3.34,1.345,1.317),IVORY)
    box(bus,Vector3(0,1.433,0),Vector3(3.302,.823,1.326),"20354b")
    box(bus,Vector3(0,1.86,0),Vector3(3.38,.173,1.343),IVORY)
    box(bus,Vector3(0,.843,0),Vector3(3.394,.184,1.343),TEAL)
    for i in range(-2,3):
        box(bus,Vector3(.67*i,1.459,.666),Vector3(.056,.788,.053),IVORY)
    for x in [-1.086,1.086]:
        for s in [-1,1]:
            tyres.append(wheel(bus,Vector3(x,.351,s*.64),.686))
            box(bus,Vector3(1.667,.69,s*.418),Vector3(.11,.212,.29),GOLD,1.)
    door=group(bus,Vector3(.348,0,.705))
    box(door,Vector3(0,.675,0),Vector3(.858,.773,.097),TEAL)
    box(door,Vector3(0,1.416,0),Vector3(.846,.731,.087),"304764")
    plaque(door,Vector3(0,1.56,.046),.842,"رمسيس",.129)
    box(bus,Vector3(.348,.268,.742),Vector3(.85,.065,.257),INK)
    for i in 6:
        smoke.append(ball(bus,Vector3.ZERO,Vector3.ONE*.22,"8995ad"))

func outdoors():
    var street=group(self)
    sets.street=street
    var first=get_child_count()
    town()
    for item in get_children().slice(first):item.reparent(street)
    for i in 5:
        var a=person(street,"sis" if i%2 else "extra",[TEAL,RED,"767cde",GOLD,"63b595"][i],"c58052",HAIR)
        a.root.scale=Vector3.ONE*(.71+.06*(i%3))
        walkers.append(a)
    vehicle()
    ballprop=prop()
    ball(ballprop,Vector3.ZERO,Vector3.ONE*.328,IVORY)
    for i in 6:
        ball(ballprop,Vector3(sin(i*PI/3),cos(i*PI/3),0)*.132,Vector3.ONE*.09,INK)
    ball(ballprop,Vector3(0,0,.143),Vector3.ONE*.082,INK)
    packet=prop()
    box(packet,Vector3.ZERO,Vector3(.344,.442,.117),"ef3945")
    plaque(packet,Vector3(0,0,.05),.32,"مقرمش",.069)
    var podium=group(self)
    sets.race=podium
    box(podium,Vector3(0,1.8,-1.66),Vector3(9,5,.26),"185481")
    box(podium,Vector3(0,-.1,0),Vector3(12,.2,9),TEAL)
    for i in range(-11,12):
        box(podium,Vector3(i*.32,2.,-1.437),Vector3(.113,5,.105),"236b95").rotation.z=i*.04
    plaque(podium,Vector3(0,2.94,-1.187),3.26,"نهائي الحارة",.29,RED)
    for i in 3:
        var y=.767-i*.219
        box(podium,Vector3((i-1)*.86,y/2,0),Vector3(.86,y,.862),[GOLD,"a3c4e1",BRASS][i])
        label(podium,Vector3((i-1)*.86,y/2,.45),str(i+1),.233,INK)
    for i in 38:
        prizes.append(box(podium,Vector3.ZERO,Vector3(.048,.093,.02),[RED,MINT,GOLD][i%3]))
    clerk=person(podium,"sis",RED,"e39665",HAIR)
    clerk.root.scale=Vector3.ONE*.79

func home():
    var g=base_set("home","d57a67","96524e")
    window(g,Vector3(-1.497,1.895,-2.25))
    box(g,Vector3(.92,1.04,-1.323),Vector3(1.83,2.072,.83),"613945")
    for i in [-1,1]:
        box(g,Vector3(.92+i*.439,1.04,-.903),Vector3(.854,1.926,.11),WOOD)
        box(g,Vector3(.92+i*.439,1.04,-.831),Vector3(.733,1.754,.04),"894343")
        ball(g,Vector3(.92+i*.092,1.04,-.785),Vector3.ONE*.088,GOLD)
    for i in 3:box(g,Vector3(1.292,2.112+i*.096,-1.23),Vector3(.828,.107,.58),[TEAL,GOLD,IVORY][i])
    box(g,Vector3(0,.026,0),Vector3(3.46,.028,2.18),RED)
    for i in range(-3,4):
        box(g,Vector3(i*.45,.049,0),Vector3(.3,.012,.3),GOLD).rotation.y=PI/4
    parcel=group(g)
    box(parcel,Vector3.ZERO,Vector3(.519,.273,.353),WOOD)
    boxlid=group(parcel,Vector3(0,.139,-.171))
    box(boxlid,Vector3(0,.021,.174),Vector3(.532,.086,.371),BRASS)
    box(parcel,Vector3(0,.083,.18),Vector3(.083,.103,.029),GOLD)
    paper=prop()
    box(paper,Vector3.ZERO,Vector3(.66,.89,.026),"ffdba2")
    for i in [-1,1]:
        box(paper,Vector3(.303*i,0,.018),Vector3(.009,.851,.01),BRASS)
        box(paper,Vector3(0,.41*i,.018),Vector3(.611,.01,.01),BRASS)
    for row in [[.294,"عقد تنازل عن الحظ",.068],[.15,"الطرف الأول   والد هوبا",.042],[.063,"المستفيد   ــــــــ",.042],[-.063,"المقابل",.042],[-.16,"٥٠٠٠ جنيه",.079]]:
        label(paper,Vector3(0,row[0],.022),row[1],row[2],INK)
    ring(paper,Vector3(.148,-.299,.021),.081,.006,RED)
    label(paper,Vector3(.148,-.299,.032),"تم البيع",.035,RED).rotation.z=.23

func cafe():
    var g=base_set("cafe","6e5167","543648")
    plaque(g,Vector3(0,2.621,-2.038),3.26,"قهوة الرضا",.333)
    for i in range(-3,4):
        box(g,Vector3(.611*i,1.527,-2.131),Vector3(.522,.706,.1),WOOD)
        box(g,Vector3(.611*i,1.527,-2.047),Vector3(.454,.603,.085),TEAL)
        box(g,Vector3(.611*i,1.527,-1.978),Vector3(.233,.233,.044),BRASS).rotation.z=.785
    for x in [-1.77,1.74]:
        rod(g,Vector3(x,1.99,-1),Vector3(x,4,-1),.022,INK)
        cyl(g,Vector3(x,2.086,-1),.302,.339,"ffb056",1.6)
        for y in [1.89,2.274]:cyl(g,Vector3(x,y,-1),.375,.076,BRASS)
        light(g,Vector3(x,1.921,-.75),1.47,3.)
    for x in [-1.7,.56]:
        box(g,Vector3(x,.502,0),Vector3(.695,.11,.59),WOOD)
        box(g,Vector3(x,.882,-.245),Vector3(.683,.837,.11),WOOD)
        for s in [-1,1]:box(g,Vector3(x+s*.242,.227,0),Vector3(.074,.5,.493),WOOD)
    cyl(g,Vector3(.196,.722,.651),1.12,.078,BRASS)
    cyl(g,Vector3(.196,.356,.651),.119,.711,WOOD)
    board=group(g,Vector3(.041,.798,.675))
    box(board,Vector3.ZERO,Vector3(.657,.047,.492),WOOD)
    for i in 6:
        for side in [-1,1]:
            box(board,Vector3(i*.097-.25,.03,side*.116),Vector3(.083,.012,.199),IVORY if i%2 else INK)
            if i%3: cyl(board,Vector3(i*.097-.25,.056,side*.165),.066,.042,RED if side<0 else IVORY)
    token_piece=cyl(board,Vector3.ZERO,.066,.049,GOLD)
    cup=mug(g,Vector3(.521,.851,.666))
    kettle=person(g,"driver",TEAL,"b96243",HAIR)
    kettle.root.scale=Vector3.ONE*.88

func bottle(g,p,c):
    var m=group(g,p)
    ball(m,Vector3(0,.171,0),Vector3(.263,.331,.263),c,.41)
    cyl(m,Vector3(0,.319,0),.12,.142,c,.34)
    cyl(m,Vector3(0,.397,0),.141,.053,BRASS)
    cyl(m,Vector3(0,.041,0),.254,.059,BRASS)
    box(m,Vector3(-.064,.212,.111),Vector3(.021,.081,.021),IVORY,.72).rotation.z=-.216
    return m

func shop():
    var g=base_set("shop","291d41","44294a")
    for j in 5:
        var y=.523+j*.558
        box(g,Vector3(0,y,-1.949),Vector3(7,.092,.53),WOOD)
        for i in range(-7,8):
            if j==3 and abs(i)<=4:continue
            bottle(g,Vector3(i*.428,y+.052,-1.857),[MINT,RED,"b888ff","57aaff",GOLD][(i+j*3+10)%5])
    for i in range(-3,4):
        box(g,Vector3(i*1.284+.642,1.664,-1.971),Vector3(.081,3.56,.465),BRASS)
    plaque(g,Vector3(0,2.535,-1.522),3.49,"عم بركة محفوظ لتجارة الحظوظ",.214,"272044")
    label(g,Vector3(0,2.183,-1.474),"بيع   •   شراء   •   استبدال",.122,GOLD)
    light(g,Vector3(-1.43,1.672,-1.32),2.4,2.6)
    g.get_child(-1).light_color=Color("47ffee")
    light(g,Vector3(1.63,1.954,-1.29),2.54,2.6)
    box(g,Vector3(.863,.459,-.09),Vector3(2.336,.912,.576),WOOD)
    box(g,Vector3(.863,.911,-.09),Vector3(2.412,.086,.647),BRASS)
    plaque(g,Vector3(.81,.59,.216),1.861,"البضاعة المباعة لا ترد ولا تستبدل",.093,INK)
    desk=group(g,Vector3(.206,.981,-.064))
    box(desk,Vector3.ZERO,Vector3(.795,.063,.516),RED)
    for i in [-1,1]:
        box(desk,Vector3(i*.181,.038,0),Vector3(.359,.037,.488),IVORY).rotation.z=.081*i
        for j in 5:box(desk,Vector3(.18*i,.063,j*.061-.12),Vector3(.244,.008,.019),WOOD)
    ticker=box(desk,Vector3.ZERO,Vector3(.352,.018,.487),IVORY)
    jar=bottle(g,Vector3(1.064,.953,0),MINT)
    jar.scale=Vector3.ONE*1.436
    plaque(jar,Vector3(0,.129,.104),.201,"هوبا",.054,INK)
    cracks=group(jar,Vector3(0,.263,.13))
    var path=[Vector3(-.029,.058,-.047),Vector3(.021,.016,-.02),Vector3(-.023,-.028,0),Vector3(.034,-.078,.003),Vector3(-.022,-.115,.007)]
    for i in 4:rod(cracks,path[i],path[i+1],.011,"391c54")
    for i in 28:
        motes.append(ball(g,Vector3.ZERO,Vector3.ONE*(.013+.005*(i%4)),GOLD,2.))
    price=plaque(g,Vector3(.33,2.,-.174),1.72,"٣٬٠٠٠٬٠٠٠ جنيه",.158,RED)
    glitter=plaque(g,Vector3(.12,1.448,.132),1.259,"المستفيد   زياد",.149,TEAL)

func flashbacks():
    var g=base_set("school","87beb1","845446")
    box(g,Vector3(0,1.88,-2.278),Vector3(4.42,1.832,.136),WOOD)
    box(g,Vector3(0,1.88,-2.148),Vector3(4.25,1.678,.142),"17514c")
    label(g,Vector3(0,2.36,-2.021),"امتحان آخر السنة",.259,IVORY)
    for x in [-.56,.56]:
        box(g,Vector3(x,.726,.399),Vector3(.989,.105,.618),WOOD)
        box(g,Vector3(x,.495,.627),Vector3(.966,.42,.053),BRASS)
        box(g,Vector3(x,.786,.351),Vector3(.387,.033,.398),IVORY)
        for side in [-1,1]:box(g,Vector3(x+.414*side,.367,.339),Vector3(.057,.723,.4),WOOD)
    school=plaque(g,Vector3(.38,1.906,.279),1.131,"الأول   زياد",.163,RED)
    g=base_set("ward","47768e","31607a")
    window(g,Vector3(-1.677,1.71,-2.218))
    plaque(g,Vector3(.028,2.417,-2.121),2.44,"غرفة العمليات",.226,"185871")
    box(g,Vector3(.151,.611,.426),Vector3(1.975,.187,.829),"7da8b7")
    box(g,Vector3(.151,.748,.426),Vector3(1.93,.155,.853),IVORY)
    box(g,Vector3(-.491,.871,.426),Vector3(.54,.162,.759),IVORY)
    box(g,Vector3(.405,.958,.426),Vector3(1.116,.328,.804),"59c6be")
    for side in [-1,1]:
        box(g,Vector3(.151+side*.797,.311,.431),Vector3(.087,.604,.607),INK)
        rod(g,Vector3(.152+side*.871,.753,.824),Vector3(.152+side*.871,1.02,.824),.033,IVORY)
    rod(g,Vector3(-.719,1.02,.824),Vector3(1.023,1.02,.824),.035,IVORY)
    box(g,Vector3(-.771,1.579,-.526),Vector3(.842,.633,.161),IVORY)
    box(g,Vector3(-.771,1.579,-.428),Vector3(.752,.521,.041),DARK)
    var last=Vector3(-1.089,1.576,-.388)
    for i in 20:
        var pt=Vector3(-1.089+.031*i,1.576+.181*sin(i*2.)*exp(-.193*pow(i-10.,2.)),-.388)
        if i:rod(g,last,pt,.018,MINT)
        last=pt
    heart=ball(g,Vector3.ZERO,Vector3.ONE*.048,MINT,1.)

func station():
    var g=base_set("gas","245485","47405b")
    box(g,Vector3(0,2.972,-1),Vector3(7,.447,2.82),RED)
    box(g,Vector3(0,2.819,-1),Vector3(7.11,.11,2.881),GOLD,1.)
    plaque(g,Vector3(0,2.999,.43),2.08,"بنزينة الحارة",.184,RED)
    box(g,Vector3(0,1.89,-2.312),Vector3(7,.193,.11),GOLD)
    for x in [-1.733,.811]:
        box(g,Vector3(x,.908,-.723),Vector3(.918,1.78,.697),RED)
        box(g,Vector3(x,1.489,-.716),Vector3(.976,.923,.737),IVORY)
        plaque(g,Vector3(x,1.771,-.313),.812,"بنزين ٩٢",.111,TEAL)
    for i in 2:
        ticks.append(plaque(g,Vector3(.811,1.421,-.301),.87,["السعر القديم","زيادة جديدة"][i],.109,INK if i==0 else RED))
    lamp=person(g,"driver","1a8786","a86741",HAIR)
    lamp.root.scale=Vector3.ONE*.863
    nozzle=group(g)
    box(nozzle,Vector3.ZERO,Vector3(.229,.147,.11),TEAL)
    rod(nozzle,Vector3(.09,.027,0),Vector3(.279,.152,0),.045,IVORY)
    rope=rod(g,Vector3.ZERO,Vector3.RIGHT,.038,INK)
    box(g,Vector3(-1.636,.459,.393),Vector3(1.901,.624,1.011),"2ebfc4")
    box(g,Vector3(-1.773,.906,.392),Vector3(1.49,.447,.9),INK)
    wheel(g,Vector3(-1.154,.313,.852),.616)

func actor(id,kind,color,skin,hair):
    var a=person(self,kind,color,skin,hair)
    cast[id]=a
    for side in [-1,1]:
        ball(a.head,Vector3(.176*side,-.055,.245),Vector3(.085,.036,.012),"e87554")
        box(a.head,Vector3(.264*side,.103,.037),Vector3(.089,.221,.17),hair)
        if id in ["D","B"]:
            box(a.head,Vector3(.065*side,-.059,.261),Vector3(.141,.047,.024),hair).rotation.z=-side*.143
    if id=="B":
        for side in [-1,1]:ring(a.head,Vector3(side*.127,.022,.275),.088,.009,GOLD)
        rod(a.head,Vector3(-.046,.022,.275),Vector3(.046,.022,.275),.011,GOLD)
        cyl(a.head,Vector3(0,.37,0),.456,.212,RED)
        rod(a.head,Vector3.ZERO+Vector3(0,.472,0),Vector3(.268,.311,.1),.026,GOLD)
        box(a.head,Vector3(0,-.244,.193),Vector3(.402,.166,.13),"f1c9ab")
    if id=="Z":
        for i in 6:ball(a.head,Vector3(-.23+.091*i,.252,.179),Vector3(.188,.207+.055*cos(i*3),.23),hair)
        box(a.body,Vector3(0,.25,.164),Vector3(.175,.174,.017),IVORY).rotation.z=.785
        label(a.body,Vector3(0,.25,.18),"Z",.116,TEAL)
    return a

func _ready():
    style="C"
    seed(125)
    rounded=bevel()
    bike=group(self)
    lighting()
    keylight=bike.get_child(0)
    cam.current=true
    cam.near=.024
    h=actor("H","hero","ff8437","bc704b",HAIR)
    d=actor("D","extra","168c82","aa603b","726068")
    b=actor("B","extra","7a3977","b96540","e1b893")
    z=actor("Z","extra","297bd2","d48651","642e25")
    phone=prop()
    box(phone,Vector3.ZERO,Vector3(.175,.331,.047),DARK)
    box(phone,Vector3(0,0,.026),Vector3(.146,.284,.012),MINT,.55)
    label(phone,Vector3(0,0,.037),"زياد",.055,INK)
    tear=ball(h.head,Vector3.ZERO,Vector3(.029,.061,.019),"8fe3ff",.37)
    tear2=ball(d.head,Vector3.ZERO,Vector3(.032,.051,.019),"8fe3ff",.37)
    outdoors()
    home()
    cafe()
    shop()
    flashbacks()
    station()
    cut=JSON.parse_string(FileAccess.get_file_as_string("res://cut.json"))
    add_child(caption)
    var ratio=get_viewport().get_visible_rect().size.x/1080.
    caption.scale=Vector2.ONE*ratio
    caption.add_theme_font_override("font",FONT)
    caption.add_theme_constant_override("outline_size",15)
    caption.add_theme_color_override("font_outline_color",Color("121928"))
    caption.size=Vector2(1000,156)
    caption.position=Vector2(40,1420)*ratio
    caption.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
    caption.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
    caption.text_direction=Control.TEXT_DIRECTION_RTL
    call_deferred("run")

func _process(_delta):
    pass

func stage(id):
    if id!=current:
        for k in sets:sets[k].visible=k==id
        current=id
    if id=="street":
        for i in walkers.size():
            var s=1 if i%2 else -1
            act(walkers[i],now,Vector3(s*(fposmod(now*.76+2.48*i,12.)-6.),.173,-1.313-.094*i),s*1.451,"walk","happy","",.22*sin(now+i),0,i)

func shoot(id,target,offset,zoom=0.):
    cam.position=target+offset*(1.-zoom)
    cam.look_at(target)
    keylight.position=target+Vector3(.66,1.13,1.568)
    keylight.light_energy=1.53 if current=="ward" else 1.88
    sample_ids[id]=true

func play(a,p,yaw,mode,mood,look=0.,pitch=0.,size=1.):
    a.root.visible=true
    a.root.scale=Vector3.ONE*size
    act(a,now,p,yaw,mode,mood,"",look,pitch,a.root.get_index()*.24)
    var line=cut.lines[cue]
    if cast.get(line[3])==a and now>=line[1] and now<line[2]:
        var values=cut.mouth[cue]
        var n=(now-line[1])*24.
        var amp=lerpf(values[mini(int(n),values.size()-1)],values[mini(int(n)+1,values.size()-1)],fposmod(n,1.))
        a.mouth.scale=Vector3(.102+.048*amp,.018+.093*amp,.026)
        a.smile.visible=amp>.63
        a.head.rotation.x+=.043*sin(now*8.)*amp
        for e in a.eyes:e[1].position.y+=.027*amp

func arm(a,i,x,y,w):
    a.arms[i][0].rotation=Vector3(x,0,y)
    a.arms[i][1].rotation.x=w

func hand(a,i):
    return a.arms[i][2].to_global(Vector3(0,-.102,0))

func lift(a,i,amount):
    arm(a,i,-.81*amount,(i*2-1)*.12,-2.64*amount)
    phone.visible=true
    phone.position=hand(a,i)+Vector3(0,.052,-.045)
    phone.rotation=Vector3(.1,1.33,0)

func norm(x,a,c):return clampf((x-a)/(c-a),0.,1.)
func blend_progress(x,a,c):return smoothstep(a,c,x)

func opening(u):
    stage("street")
    if cue==0:
        bus.visible=true
        var f=blend_progress(u,.06,.485)
        var x=-1.44+f*1.82
        bus.position=Vector3(.79+.344*f,.024*sin(now*55)*blend_progress(u,.48,.54)*(1.-blend_progress(u,.66,.79)),-.176)
        door.position.x=.348-.83*(1.-blend_progress(u,.441,.558))
        for o in tyres:o.rotation.z=-f*.98
        for i in smoke.size():
            var q=fposmod(now*.88+i*.167,1.)
            smoke[i].visible=u>.54
            smoke[i].position=Vector3(-1.63-q*.611,.29+q*.926,.69)
            smoke[i].scale=Vector3.ONE*(.125+q*.376)
        play(h,Vector3(x,0,.933),1.26-1.44*blend_progress(u,.501,.757),"run" if u<.47 else "idle","happy" if u<.493 else "shock",-.333,-.055)
        if u>.475:arm(h,1,-1.36,.37,-.364)
        if u<.49:shoot(1,Vector3(x+.28,1.046,.797),Vector3(.93,.332,4.43),u*.21)
        elif u<.721:shoot(2,Vector3(.214,1.,.67),Vector3(-.61,.259,4.38),.104*norm(u,.49,.72))
        else:shoot(3,h.head.global_position-Vector3.UP*.185,Vector3(-.313,.113,2.15),.16*norm(u,.72,1.))
    elif u<.28:
        play(h,Vector3.ZERO,0.,"idle","shock",0,.31)
        arm(h,0,-1.186,-.284,-1.064)
        packet.visible=true
        packet.position=hand(h,0)+Vector3(.112,.111,0)
        packet.rotation.z=.436+sin(33*now)*.21
        shoot(4,Vector3(0,1.28,.02),Vector3(.423,.298,2.66))
    elif u<.535:
        play(h,Vector3(-.36,0,0),.819,"idle","shock",-.21,.26)
        ballprop.visible=true
        var f=norm(u,.28,.535)
        ballprop.position=Vector3(.254,.161+.385*sin(PI*f),.181)
        ballprop.scale=Vector3(1.,1.-.78*blend_progress(f,.51,.89),1.)
        ballprop.rotation.z=4*f
        shoot(5,Vector3(0,.938,0),Vector3(.439,.135,3.09))
    else:
        stage("race")
        play(h,Vector3(.86,.33,0),-.232,"idle","shock",-.168,0.,.829)
        act(clerk,now,Vector3(-.86,.765,0),.286,"wave","happy")
        for i in prizes.size():
            prizes[i].position=Vector3(1.58*sin(i*41.),3.13-fposmod(now*1.85+i*.313,3.22),.515)
            prizes[i].rotation=Vector3(i,now*5,i+now*3)
        shoot(6,Vector3(0,1.371,0),Vector3(0,.11,5.396),.06*norm(u,.53,1.))

func find_paper(u):
    stage("home")
    var fall=blend_progress(u,.395,.692) if cue==2 else 1.
    parcel.position=Vector3(.225-.139*fall,2.216-2.024*fall+.143*sin(PI*norm(u,.69,.8)),.031*fall-.821*(1.-fall))
    parcel.rotation.z=.733*sin(PI*fall)
    boxlid.rotation.x=-2.04*blend_progress(fall,.85,1.)
    play(h,Vector3(-.365,0,.095),.814 if cue==2 else .121,"idle","focus" if fall<.45 else "shock",-.106,(-.391+.864*fall) if cue==2 else .261-.566*blend_progress(u,.26,.54)*int(cue==4))
    if cue==2:
        arm(h,1,-2.589+2.31*fall,.258,-.256)
        if u<.539:shoot(7,Vector3(.034,1.313,-.211),Vector3(-.745,.421,4.596),u*.22)
        else:shoot(8,Vector3(-.06,maxf(.671,parcel.position.y+.137),-.129),Vector3(.34,.484,3.15),.146*fall)
    else:
        arm(h,1,-.89,.045,-1.33)
        paper.visible=true
        paper.position=hand(h,1)+Vector3(.148,.053,.084)
        paper.rotation=Vector3(-.189,.026,.063*sin(now*4.))
        if cue==3 and u<.716:shoot(9,paper.position,Vector3(.054,.061,1.535),u*.186)
        else:
            paper.scale=Vector3.ONE*.603
            shoot(10,h.head.global_position-Vector3.UP*.193,Vector3(-.276,.167,2.168),.116*blend_progress(u,.16,.56))
            arm(h,0,-.422,-1.33*blend_progress(u,.15,.52),-.536)

func coffee(u):
    stage("cafe")
    token_piece.position=Vector3(-.206+.293*blend_progress(u,.031,.368) if cue==5 else .087,.069,-.088)
    var drop=0. if cue==5 else (blend_progress(u,.04,.501) if cue==6 else 1.)
    act(kettle,now,Vector3(-1.7,.027,0),.955,"sit","happy","",-.366)
    play(d,Vector3(.56,.017,0),-.812,"sit","shock" if cue==6 else "sad",.363-.51*blend_progress(u,.16,.51),.163*drop)
    arm(d,0,-.664,-.077,-2.11+.867*drop)
    cup.position=hand(d,0)+Vector3(.044,.071,0)
    cup.position=cup.position.lerp(Vector3(.532,.862,.589),drop)
    var x=-1.342+.829*blend_progress(u,0,.449) if cue==5 else -.513
    play(h,Vector3(x,0,.041),.873,"walk" if x<-.527 else "idle","focus",-.147,.213)
    arm(h,1,-.746,.03,-1.29)
    paper.visible=true
    paper.position=hand(h,1)+Vector3(.069,.11,.042)
    paper.rotation=Vector3(.046,.982,.125)
    paper.scale=Vector3.ONE*.427
    if cue==5:shoot(11,Vector3((x+.506)/2,1.029,0),Vector3(-.252,.352,5.22),u*.207)
    elif cue==6:shoot(12,d.head.global_position-Vector3.UP*.184,Vector3(-.668,.162,2.264),.122*u)
    else:
        arm(h,0,-.663,-1.177*sin(PI*u),-.677)
        shoot(13,h.head.global_position-Vector3.UP*.17,Vector3(.86,.102,2.307),.08*u)

func bazaar(u):
    if cue==8 and u<.54:
        stage("street")
        var x=-1.031+2.942*u
        play(d,Vector3(x+.49,0,.282),1.302,"walk","sad",-.508)
        play(h,Vector3(x-.35,0,.123),1.156,"walk","focus",-.253)
        shoot(14,Vector3(x,1.061,0),Vector3(1.671,.281,4.326))
        return
    if cue==14 and u>.304:
        stage("school")
        play(h,Vector3(-.56,-.052,0),.428,"sit","focus",.208,.25)
        play(z,Vector3(.56,-.052,0),-.55,"sit","happy",-.222+.867*blend_progress(u,.56,.74),.427-.535*blend_progress(u,.56,.74))
        arm(h,1,-1.032,.33,-.574)
        arm(z,0,-1.064,-.27,-.619)
        school.visible=u>.667
        if school.visible:arm(z,1,-.576,2.309+.226*sin(now*8),-.28)
        shoot(24,Vector3(.012,1.106,0),Vector3(-.376,.655,4.277),.106*u)
        return
    stage("shop")
    var turn=blend_progress(u,.041,.693) if cue==13 else float(cue>13)
    ticker.rotation.z=PI*turn
    ticker.position=Vector3(.175*cos(turn*PI),.081+.175*sin(turn*PI),0)
    price.visible=cue==11 and u>.157
    price.scale=Vector3.ONE*(.701+.299*blend_progress(u,.151,.291))
    glitter.visible=cue==14 and u<.147
    play(b,Vector3(.394,0,-.682),-.457,"idle","happy" if cue!=11 else "focus",.09,.267-.312*blend_progress(u,.25,.59))
    arm(b,0,-.748,-.176,-.849-.255*sin(now*4.))
    arm(b,1,-.85,.269,-1.021)
    play(h,Vector3(-.721,0,.321),.847,"idle","shock" if cue in [10,11,14] else "focus",-.349,-.049)
    play(d,Vector3(-1.528,0,.082),.594,"idle","sad",-.137,.118)
    if cue==8:shoot(15,Vector3(0,1.842,-.49),Vector3(.16,.446,6.52),.091*norm(u,.53,1.))
    elif cue==9:
        if u<.57:shoot(16,Vector3(-.13,1.145,-.152),Vector3(.704,.44,4.392),.189*u)
        else:shoot(17,Vector3(.771,1.299,-.03),Vector3(.529,.219,2.499),.143*u)
    elif cue==10:shoot(18,h.head.global_position-Vector3.UP*.137,Vector3(.768,.088,1.973))
    elif cue==11:shoot(19,Vector3(.33,1.472,-.493),Vector3(-.24,.06,3.46),.074*u)
    elif cue==12:
        h.head.rotation.y=-1.211*blend_progress(u,0,.213)
        arm(h,0,-.656,-1.025-.32*sin(now*7),-.76)
        shoot(20,Vector3(-1.114,1.321,.148),Vector3(.194,.247,3.254),.108*u)
    elif cue==13:
        if u<.441:shoot(21,h.head.global_position-Vector3.UP*.163,Vector3(.436,.082,2.372))
        else:shoot(22,Vector3(.209,1.056,-.027),Vector3(-.21,1.178,1.553),u*.194)
    elif cue==14:
        if u<.147:shoot(23,Vector3(.12,1.375,.106),Vector3(0,.189,2.99))
        else:shoot(25,h.head.global_position,Vector3(.453,.043,1.918),.168*norm(u,.147,.304))

func memory(u):
    stage("ward")
    play(h,Vector3(-.312,.969,.427),0.,"idle","sad",0.,0.,.462)
    h.root.rotation.z=PI/2
    h.root.position.x=.276
    h.root.position.y=1.092
    h.head.rotation.x=-.465
    for eye in h.eyes:eye[0].scale.y=.076
    play(d,Vector3(.592,0,-.287),-.793,"idle","sad",-.197,.36)
    arm(d,0,-1.028,-.245,-.568)
    tear2.visible=true
    tear2.position=Vector3(-.12,-.092,.247)
    heart.position=Vector3(-1.089+.62*fposmod(now*1.12,1.),1.567,-.365)
    shoot(28,Vector3(.014,1.273,.189),Vector3(-.608,1.034,4.282),.198*u)

func family(u):
    if cue==16 and u<.886:
        memory(u)
        return
    stage("street")
    var hug=blend_progress(now,cut.lines[16][2]-.41,cut.lines[16][2]+.416)*(1.-blend_progress(now,cut.lines[17][0]+.469,cut.lines[17][0]+1.261))
    var answer=blend_progress(now,cut.lines[17][0]+.614,cut.lines[17][0]+1.569)
    var stop=1.-blend_progress(u,.012,.32) if cue==15 else 0.
    play(d,Vector3(-.447+.18*hug,0,.071-.132*hug),.93,"idle","sad",-.238,.146*hug)
    play(h,Vector3(.416-.176*hug+.126*answer+.371*stop,0,.262+.171*hug),-.979+1.341*answer+1.879*stop,"idle","shock" if answer>.424 else "sad",.249-.428*answer,.17*hug)
    arm(d,1,-1.502-.21*hug,.086,-.343-.524*hug)
    arm(d,0,-1.338*hug,-.365,-.944*hug)
    arm(h,0,-1.543*hug,-.182,-.841*hug)
    arm(h,1,-1.565*hug,.321,-.627*hug)
    if cue>=16:
        tear.visible=true
        tear.position=Vector3(.125,-.069-.123*hug,.248)
    if hug>.03:
        h.body.rotation.x=.015+.117*hug
        d.body.rotation.x=.015+.087*hug
        h.head.rotation.y+=.989*hug
        d.head.rotation.y-=.406*hug
        for eye in h.eyes:eye[0].scale.y=1.-.889*hug
    if answer>.01:lift(h,1,answer)
    if cue==15 and u<.429:shoot(26,Vector3(.132,1.172,0),Vector3(.671,.276,3.834),.117*u)
    elif cue==15:shoot(27,d.head.global_position-Vector3.UP*.149,Vector3(.398,.13,2.263),.088*u)
    elif answer<.521:shoot(29,Vector3(0,1.283,.164),Vector3(.246,.37,3.166),.175*hug)
    else:shoot(30,h.head.global_position-Vector3.UP*.16,Vector3(.563,.154,2.436),.106*answer)

func finale(u):
    if now>=cut.lines[19][2]+.296:
        stage("shop")
        var f=norm(now,cut.lines[19][2]+.296,cut.length)
        play(b,Vector3(.554,0,-.619),.451,"idle","happy",-.326,.256)
        price.visible=false
        glitter.visible=false
        cracks.visible=f>.29
        jar.rotation.z=.044*sin(57*now)*sin(f*PI)
        shoot(34,Vector3(.94+.116*f,1.332-.09*f,0),Vector3(.317,.12,2.512),.513*f)
        return
    stage("gas")
    var f=blend_progress(u,.36,.54) if cue==19 else 0.
    ticks[0].visible=f<.5
    ticks[1].visible=f>=.5
    for tick in ticks:tick.rotation.x=PI*(f if f<.5 else f-1.)
    act(lamp,now,Vector3(1.443,0,-.446),-.97,"idle","happy")
    arm(lamp,0,-1.485-.498*sin(f*PI),-.069,-.365)
    play(z,Vector3(-.312,0,.228),.273,"idle","shock",.482-.794*f,-.275*f)
    lift(z,0,1.)
    arm(z,1,-1.068-.55*f,.498,-.875)
    nozzle.position=hand(z,1)
    nozzle.rotation.z=f*.421
    var start=Vector3(.436,.975,-.248)
    var delta_pos=nozzle.position-start
    rope.position=start+delta_pos*.5
    rope.scale.y=delta_pos.length()
    rope.quaternion=Quaternion(Vector3.UP,delta_pos.normalized())
    if cue==17:shoot(31,Vector3(-.214,1.351,.244),Vector3(.236,.137,2.655),.136*u)
    elif u<.55:shoot(32,Vector3(.768,1.496,-.258),Vector3(.331,.081,2.59),.103*u)
    else:shoot(33,Vector3(.327,1.248,0),Vector3(.055,.134,5.42),.137*blend_progress(u,.52,1.))

func draw_time(t):
    now=t
    cue=0
    while cue<19 and t>=cut.lines[cue+1][0]:cue+=1
    var u=norm(t,cut.lines[cue][0],cut.lines[cue][2])
    for a in cast.values():
        a.root.visible=false
        a.root.rotation.z=0
    for g in props:g.visible=false
    tear.visible=false
    tear2.visible=false
    cracks.visible=false
    jar.rotation.z=0
    paper.scale=Vector3.ONE
    if cue<=1:opening(u)
    elif cue<=4:find_paper(u)
    elif cue<=7:coffee(u)
    elif cue<=14:bazaar(u)
    elif cue<=16 or (cue==17 and t<cut.lines[17][1]) or cue==18:family(u)
    else:finale(u)
    if current=="shop":
        for i in motes.size():
            motes[i].position=Vector3(.92+.34*cos(i+t*2),1.32+fposmod(i*.354+t*.544,1.27),.319*sin(i+t*2))
    var ratio=get_viewport().get_visible_rect().size.x/1080.
    caption.position.y=(1502 if cue in [1,2,3,11,13,16] else 1420)*ratio
    var words=""
    var color=IVORY
    for part in cut.subs:
        if t>=part[0] and t<part[1]:
            words=part[2]
            color={"D":"a2fff0","B":"ffe375","Z":"b6e5ff"}.get(part[3],"ffffff")
            break
    if words!=caption.text:
        caption.text=words
        var size=66
        while FONT.get_string_size(words,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x>918 and size>30:size-=2
        caption.add_theme_font_size_override("font_size",size)
        caption.modulate=Color(color)

func run():
    var opts=OS.get_cmdline_user_args()
    var mode=opts[0]
    var fps=int(opts[1])
    var part=int(opts[2])
    var n=roundi(cut.length*fps)
    var check=mode=="check"
    var dest=ProjectSettings.globalize_path("res://").path_join("../"+("draft" if mode=="draft" else "frames")).simplify_path()
    var observed={}
    for i in range(0 if part<0 else floori(part*n/8.),n if part<0 else floori((part+1)*n/8.)):
        draw_time(i/float(fps))
        if check:
            if not cam.global_transform.is_finite() or not sets[current].visible:
                get_tree().quit(1)
                return
            if i%72==0:await get_tree().process_frame
            continue
        var file="%05d.jpg"%i
        if mode=="stills":
            var id=sample_ids.keys().back()
            if observed.has(id):continue
            observed[id]=true
            file="still%02d.jpg"%id
        await RenderingServer.frame_post_draw
        var img=get_viewport().get_texture().get_image()
        if img.save_jpg(dest.path_join(file),.928 if mode=="draft" else .974)!=OK:
            get_tree().quit(1)
            return
    print("LUCK_OK ",n," frames / ",sample_ids.size()," shots")
    get_tree().quit()
