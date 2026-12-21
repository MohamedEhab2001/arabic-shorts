extends "res://luck.gd"

const LAPIS="123564"
const SUN="ffbf51"
var king
var lid
var jersey
var spade
var dust=[]
var beam
var flat

func _ready():
    super._ready()
    king=actor("T","extra",IVORY,"ac5733",LAPIS)
    var head=king.head
    box(head,Vector3(0,.27,-.018),Vector3(.725,.195,.57),LAPIS)
    for s in [-1,1]:
        var wing=group(head,Vector3(.33*s,.003,-.038))
        wing.rotation.z=s*.18
        box(wing,Vector3.ZERO,Vector3(.155,.749,.395),LAPIS)
        for j in 7:box(wing,Vector3(0,j*.102-.309,.009),Vector3(.163,.035,.416),SUN)
        box(head,Vector3(s*.167,.015,.25),Vector3(.136,.019,.015),INK).rotation.z=s*.17
    box(head,Vector3(0,.218,.269),Vector3(.703,.073,.039),SUN)
    box(head,Vector3(0,.263,.31),Vector3(.108,.108,.044),GOLD).rotation.z=.785
    ball(head,Vector3(0,.274,.332),Vector3(.068,.081,.038),MINT,.5)
    for i in 3:
        box(king.body,Vector3(0,.23+.052*i,.173),Vector3(.2+.093*i,.068,.029),[GOLD,TEAL,GOLD][i])
    box(king.body,Vector3(0,0,.17),Vector3(.423,.088,.03),LAPIS)
    box(king.body,Vector3(0,-.043,.198),Vector3(.12,.165,.026),GOLD)
    jersey=prop()
    box(jersey,Vector3.ZERO,Vector3(.486,.545,.058),RED)
    for s in [-1,1]:
        box(jersey,Vector3(.292*s,.178,0),Vector3(.202,.198,.06),RED).rotation.z=-.42*s
        box(jersey,Vector3(.19*s,.257,.032),Vector3(.105,.026,.018),IVORY)
    label(jersey,Vector3(0,.135,.042),"مصر",.122,IVORY)
    label(jersey,Vector3(0,-.081,.043),"90",.225,IVORY)
    spade=prop()
    rod(spade,Vector3(0,-.65,0),Vector3(0,.38,0),.054,WOOD)
    box(spade,Vector3(0,.382,0),Vector3(.258,.063,.079),BRASS)
    box(spade,Vector3(0,-.735,0),Vector3(.31,.306,.051),"7497a6")
    flat=group(sets.cafe,Vector3(-.55,0,0))
    box(flat,Vector3(0,.50,0),Vector3(.59,.106,.479),WOOD)
    for s in [-1,1]:box(flat,Vector3(.241*s,.243,0),Vector3(.074,.5,.403),WOOD)
    price.visible=false
    glitter.visible=false
    cracks.visible=false
    desk.visible=false
    jar.visible=false
    for obj4 in sets.shop.get_children():
        if obj4.position.z>-.6 and obj4.position.y<1.:obj4.visible=false
    crypt_set()

func crypt_set():
    var g=base_set("tomb","372442","57333a")
    for j in range(7):
        for i in range(-5,6):
            box(g,Vector3(i*.867+.415*(j%2),.29+j*.54,-2.17),Vector3(.848,.52,.23),["81524a","985545","693d42"].pick_random())
    for s in [-1,1]:
        var x=1.42*s
        cyl(g,Vector3(x,1.64,-1.59),.48,3.4,"bb6946")
        for y in [.23,.396,2.61,2.76,3.19]:cyl(g,Vector3(x,y,-1.59),.568,.118,SUN)
        for k in 5:
            box(g,Vector3(x,.671+k*.385,-1.342),Vector3(.16,.16,.03),LAPIS).rotation.z=PI*.25
        cyl(g,Vector3(x,1.36,-1.08),.29,.21,BRASS)
        ball(g,Vector3(x,1.58,-1.08),Vector3(.19,.365,.19),"ff9c39",2.)
        light(g,Vector3(x,1.71,-.91),2.7,2.88)
        for k in 14:
            box(g,Vector3(s*randf_range(1.18,2.3),.06,randf_range(-1.32,1.)),Vector3(.24,.16,.23),"b56e4b").rotation.y=k
    var sarc=group(g,Vector3(-.35,0,0))
    box(sarc,Vector3(0,1.08,-.48),Vector3(1.104,2.16,.238),SUN)
    box(sarc,Vector3(0,1.08,-.338),Vector3(.974,2.034,.078),LAPIS)
    for s in [-1,1]:
        box(sarc,Vector3(.536*s,1.079,-.267),Vector3(.094,2.17,.401),BRASS)
        for j in 10:box(sarc,Vector3(.53*s,.144+.204*j,-.056),Vector3(.086,.163,.026),TEAL if j%2 else GOLD)
    lid=group(sarc,Vector3(-.59,0,.501))
    box(lid,Vector3(.59,1.09,0),Vector3(1.18,2.18,.135),SUN)
    box(lid,Vector3(.59,1.08,.067),Vector3(1.036,2.019,.053),LAPIS)
    ball(lid,Vector3(.59,1.569,.104),Vector3(.689,.763,.196),GOLD)
    for s in [-1,1]:
        ball(lid,Vector3(.59+s*.139,1.604,.212),Vector3(.152,.059,.022),INK)
        for i in 5:box(lid,Vector3(.59+s*.204,.34+i*.165,.112),Vector3(.46,.071,.035),SUN if i%2 else MINT).rotation.z=.37*s
    beam=light_source(g)
    for i in 44:dust.append(ball(g,Vector3.ZERO,Vector3.ONE*randf_range(.007,.026),GOLD,1.4))

func light_source(g):
    light(g,Vector3(-.45,1.79,.61),1.8,2.1)
    var source=g.get_child(-1)
    source.light_color=Color("4ddddd")
    return source

func beat05(i,delay,duration):
    var start=cut.lines[i][0]+delay
    return smoothstep(start,start+duration,now)

func gesture(a,i,k):
    arm(a,i,-.19-.71*k,(i*2-1)*(.1+.38*k),-.24-1.03*k)

func reach(a,i,target,weight):
    var upper=a.arms[i][0]
    var lower=a.arms[i][1]
    var p=upper.get_parent().to_local(target)-upper.position
    var length=clampf(p.length(),.092,.627)
    var bend=acos(clampf((length*length-.282*.282-.346*.346)/(.564*.346),-1.,1.))
    var angle=atan2(.346*sin(bend),.282+.346*cos(bend))
    var aim=Quaternion(Vector3.DOWN,p.normalized())*Quaternion(Vector3.RIGHT,angle)
    upper.quaternion=upper.quaternion.slerp(aim,weight)
    lower.rotation.x=lerpf(lower.rotation.x,-bend,weight)

func crypt_scene(u):
    stage("tomb")
    var spring=beat05(0,.04,.58)
    var shut=beat05(24,cut.lines[24][2]-cut.lines[24][0]-.13,.32)
    var open_amt=spring*(1.-shut)
    lid.rotation.y=-2.69*open_amt-.08*sin(PI*open_amt)
    beam.light_energy=.26+1.08*open_amt+1.65*sin(PI*open_amt)
    for i in dust.size():
        dust[i].position=Vector3(-.45+1.26*sin(i*4.1+now*.48),fposmod(i*.337+now*.32,2.51),.44+.43*cos(i*1.73))
    var grab=beat05(0,.53,.24)*(1.-beat05(1,.11,.28))
    var jump=beat05(1,.07,.56)
    var springback=sin(PI*jump)
    var recoil=jump-.19*sin(PI*jump)
    var xp=.397+.51*recoil+.065*grab
    var yp=.042+.19*springback
    var zp=.811-.44*jump-.116*grab
    
    if cue>=7:xp=.893
    if cue<25 or shut<1.:
        play(king,Vector3(-.35,0,.087+.184*grab+.263*beat05(7,.014,.58)*(1.-beat05(24,0,.37))),.58*open_amt,"idle","shock" if cue<=1 else ("focus" if cue==9 else "happy"),.29*open_amt,.21*(1.-open_amt))
        king.body.rotation.x=.125*grab+.09*beat05(7,.12,.26)*(1.-beat05(8,0,.22))
        if cue>=24:
            king.head.rotation.y=.31-.31*shut
            arm(king,0,-.48*(1.-shut),-.61*(1.-shut),-1.31*(1.-shut))
        if cue==7 or cue==9:gesture(king,1,sin(PI*u))
        if cue==10:
            var show=beat05(10,.11,.65)
            arm(king,1,-.39-.59*show,.17,-.33-.814*show)
            jersey.visible=true
            jersey.position=hand(king,1)+Vector3(-.165,-.223,.14)
            jersey.rotation=Vector3(-.08,-.11,.226*sin(now*5)*(1.-show)+.057)
    play(h,Vector3(xp,yp,zp),-.97,"idle","shock" if cue<9 else "focus",-.09+.23*beat05(26,.08,.33),.13*grab)
    h.body.rotation.x=.29*(1.-spring)-.26*springback+.085*grab
    if cue<2:
        reach(h,0,Vector3(.184,1.24,.59),1.-beat05(0,.05,.264))
        for i in 2:gesture(h,i,(.34 if i==0 else .72)*spring+.16*springback)
        reach(king,1,h.body.to_global(Vector3(-.085,.248,.171)),grab)
    if cue==8:gesture(h,0,sin(PI*u))
    if cue>=25 and shut>=1.:
        play(z,Vector3(-.61,0,1.04),.59,"idle","sad",.31)
        gesture(z,1,sin(PI*u) if cue==25 else .1)
        var take=beat05(26,.177,.484)
        var hit=beat05(26,.77,.45)
        var p=Vector3(-.143+.421*take,1.03+.074*sin(PI*take)-.201*hit,1.252-.22*take)
        reach(z,1,p,1.-beat05(26,.42,.21))
        reach(h,0,p,beat05(26,0,.38))
        spade.visible=true
        spade.position=p
        spade.rotation.z=-.07+.267*take-.31*hit
        h.body.rotation.x=.44*hit
        h.head.rotation.x=-.34*hit
    if cue==0 and now<.53:shoot(0,Vector3(-.116,1.253,.47),Vector3(.1,.39,3.8),now*.17)
    elif cue==0:shoot(1,Vector3(.037,1.258,.281),Vector3(.27,.21,3.79),.115*u)
    elif cue==1:shoot(2,Vector3(xp,1.295+yp,.312),Vector3(-.71,.13,2.37+.59*jump))
    elif cue==7:shoot(9,Vector3(-.347,1.33,.154),Vector3(.7,.09,2.521),.055*u)
    elif cue==8:shoot(10,Vector3(.873,1.32,.306),Vector3(-.651,.11,2.597),.061*u)
    elif cue==9:shoot(11,Vector3(-.34,1.35,.124),Vector3(.654,.046,2.339),.077*u)
    elif cue==10:shoot(12,Vector3(-.079,1.171,.678),Vector3(.442,.142,3.544),.074*u)
    elif cue==24 or (cue==25 and shut<1.):shoot(27,Vector3(-.362,1.203,.173),Vector3(.183,.041,3.074+.582*shut))
    elif cue==25:shoot(28,Vector3(-.429,1.245,1.04),Vector3(.35,.15,2.847))
    else:shoot(29,Vector3(.091,1.076,.692),Vector3(-.12,.291,4.888),.055*u)

func talk_cafe(u):
    stage("cafe")
    act(kettle,now,Vector3(-1.7,.023,0),.955,"sit","happy","",-.366)
    var lean=beat05(3,0,.46)*(1.-beat05(4,0,.38))
    var blink=beat05(6,.425,.256)
    play(h,Vector3(-.55,.01,0),.689,"sit","focus" if cue==6 else "happy",.214-.77*beat05(4,0,.44)+.828*beat05(5,0,.364))
    play(z,Vector3(.56,.01,0),-.692,"sit","shock" if blink>.54 else "happy",-.247+.64*beat05(5,.01,.28)-.636*blink)
    z.body.rotation.x=.02+.236*lean-.136*blink
    h.head.rotation.z+=.145*beat05(6,.125,.32)
    var sip=beat05(2,.062,.71)*(1.-beat05(2,1.94,.631))
    arm(h,0,-.93+.47*sip,-.11,-.59-1.66*sip)
    cup.position=hand(h,0)+Vector3(.064,.067,.101)
    cup.rotation.z=-.46*sip
    if cue in [4,6]:gesture(h,1,sin(PI*u))
    if cue in [3,5]:gesture(z,0,sin(PI*u))
    token_piece.position=Vector3(-.181+.248*beat05(2,.08,.47),.071,.086)
    if cue==2 and u<.34:shoot(3,Vector3(.021,.887,.438),Vector3(.118,1.34,2.235),.115*u)
    elif cue==2:shoot(4,Vector3(.04,1.077,.027),Vector3(.41-.78*u,.359,4.316),u*.091)
    elif cue in [3,5]:shoot(5 if cue==3 else 7,Vector3(.55,1.156,.033),Vector3(-.62,.152,2.461),.076*u)
    elif cue==4:shoot(6,Vector3(-.544,1.14,.033),Vector3(.65,.129,2.432),.069*u)
    else:shoot(8,Vector3(.01,1.117,.056),Vector3(.13,.213,4.049),.068*u)

func stroll(a,pos,phase,mood,glance):
    play(a,pos,1.045,"idle",mood,glance)
    a.body.rotation.y=.115*sin(phase)
    a.body.rotation.z=.031*cos(phase)
    a.body.position.y=.789+.018*cos(2.*phase)
    for j in 2:
        var q=phase+j*PI
        var bend=.094+.63*pow(maxf(0.,cos(q)),2.)
        a.legs[j][0].rotation.x=-.381*sin(q)-.48*bend
        a.legs[j][1].rotation.x=bend
        arm(a,j,.27*sin(q),.11*(j*2-1),-.326-.096*cos(q))

func alley(u):
    stage("street")
    var a=now-cut.lines[11][0]
    var x=-4.3+.68*a
    var turn=beat05(13,.28,.6)*(1.-beat05(14,.13,.4))
    stroll(king,Vector3(x-.503,0,.445),a*4.13,"happy" if cue>12 else "focus",.16-.94*turn)
    stroll(h,Vector3(x+.51,0,.19),a*4.13+1.14,"shock" if cue>=14 else "focus",-1.59)
    king.head.rotation.x+=.21*turn
    if cue in [11,15]:gesture(king,0,sin(PI*u))
    if cue==14:gesture(h,0,sin(PI*u))
    ballprop.visible=a<2.78
    ballprop.position=Vector3(x+2.33-1.72*a,.19+.32*abs(sin(a*4.45)),1.13)
    ballprop.rotation.z=a*9.
    if cue==11:shoot(13,Vector3(x,1.076,.242),Vector3(1.24,.252,5.056),.08*u)
    elif cue in [12,14]:shoot(14 if cue==12 else 16,Vector3(x+.478,1.305,.19),Vector3(-.304,.162,2.685),u*.054)
    elif cue==13:shoot(15,Vector3(x-.452,1.312,.431),Vector3(1.361,.078,2.708),u*.06)
    else:shoot(17,Vector3(x,1.125,.26),Vector3(.964-u*.894,.106,4.96),.05*u)

func reunion(u):
    stage("shop")
    var meet=beat05(16,.183,1.33)
    var hug=beat05(17,.026,.536)*(1.-beat05(17,1.8,.651))
    var part=beat05(17,1.813,.601)
    var turn=beat05(18,.102,.425)
    var dodge=beat05(21,0,.246)
    var shock=beat05(19,cut.lines[19][2]-cut.lines[19][0]-.619,.321)
    var drop=beat05(23,.133,.313)
    var tx=-1.306+.99*meet-.12*part
    var bx=.786-.476*meet+.204*part
    var bounce=sin(PI*meet)
    play(king,Vector3(tx,.083*bounce,.367-.171*hug),.718+.706*hug-.906*turn+1.003*dodge,"idle","shock" if drop>.61 else "happy",.245-.643*turn+.735*dodge-.94*beat05(22,1.87,.456),-.132*drop)
    play(b,Vector3(bx,0,.34+.187*hug),-.77-.622*hug,"idle","happy",-.27-.349*turn+.26*dodge)
    play(h,Vector3(-1.465,0,.793),.78,"idle","shock" if cue<=20 else "focus",.252+.217*shock)
    h.body.rotation.x=-.162*shock+.283*beat05(20,.08,.493)-.115*dodge
    h.head.rotation.z+=.183*beat05(20,.09,.431)*(1.-dodge)
    for pair in [[king,1.],[b,-1.]]:
        var person05=pair[0]
        var step=sin(4*PI*meet)*bounce
        for i in 2:
            var q=step*pair[1]*(2*i-1)
            person05.legs[i][0].rotation.x=-.43*q
            person05.legs[i][1].rotation.x=.45*maxf(0.,q)
    if cue<=17:
        var spread=beat05(16,.037,.385)*(1.-part)
        for i in 2:
            var s=i*2-1
            arm(king,i,-1.31*spread,s*(.095+.98*spread-.76*hug),-.19-.44*hug)
            arm(b,i,-1.35*(meet-part),s*(.11+.934*meet-.76*hug-.92*part),-.23-.43*hug)
        king.head.rotation.z+=.115*hug
        b.head.rotation.z-=.079*hug
    if cue in [18,20,23]:gesture(h,1,sin(PI*u))
    if cue in [19,21]:gesture(b,0,sin(PI*u))
    if cue==22:gesture(king,0,sin(PI*u))
    for i in motes.size():
        motes[i].visible=true
        motes[i].position=Vector3(1.98*sin(i*1.84+.28*now),.18+fposmod(i*.45+.348*now,2.46),-.67)
    if cue==16:shoot(18,Vector3(-.394+.42*meet,1.277,.211),Vector3(.16,.149,5.73),.18*u)
    elif cue==17:shoot(19,Vector3(.01,1.311,.333),Vector3(-.51+.813*u,.164,3.748),.059*sin(PI*u))
    elif cue==18:shoot(20,Vector3(-.536,1.157,.523),Vector3(.105,.238,6.116),.065*u)
    elif cue==19 and shock<.88:shoot(21,Vector3(.507,1.37,.35),Vector3(-.82,.052,2.633),.091*u)
    elif cue<=20:shoot(22,Vector3(-1.438,1.341,.796),Vector3(.796,.088,2.617),.082*beat05(20,.012,1.81))
    elif cue==21:shoot(23,Vector3(.029,1.257,.334),Vector3(-.42,.125,4.017),.04*u)
    elif cue==22:shoot(24,Vector3(-.393,1.321,.363),Vector3(.358-.862*u,.105,2.97),.094*u)
    elif u<.631:shoot(25,Vector3(-1.461,1.299,.766),Vector3(.781,.124,2.564))
    else:shoot(26,Vector3(-.454,1.398,.367),Vector3(.161,.079,2.286),.078*norm(u,.63,1.))

func draw_time(t):
    now=t
    cue=0
    while cue+1<cut.lines.size() and t>=cut.lines[cue+1][0]:cue+=1
    var u=norm(t,cut.lines[cue][0],cut.lines[cue][2])
    for a in cast.values():a.root.visible=false
    for g in props:g.visible=false
    tear.visible=false
    tear2.visible=false
    if cue<=1 or cue in [7,8,9,10] or cue>=24:crypt_scene(u)
    elif cue<=6:talk_cafe(u)
    elif cue<=15:alley(u)
    else:reunion(u)
    var ratio=get_viewport().get_visible_rect().size.x/1080.
    caption.position.y=1430*ratio
    var words=""
    var color=IVORY
    for part in cut.subs:
        if t>=part[0] and t<part[1]:
            words=part[2]
            color={"T":"a2fff0","B":"ffe375","Z":"b6e5ff"}.get(part[3],"ffffff")
            break
    if words!=caption.text:
        caption.text=words
        var size=74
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
    print("TOTA_OK ",n," frames / ",sample_ids.size()," shots")
    get_tree().quit()
