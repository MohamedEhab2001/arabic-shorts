extends "res://motion.gd"

func run():
    caption.visible=false
    var opts=OS.get_cmdline_user_args()
    var mode=opts[1]
    if mode!="A":
        for a in [king,h,b]:soles(a)
    if mode=="C":prepare_faces()
    for f in 120:
        var sec=f/24.
        var t0=minf(sec,2.99)
        for a in [king,h,b]:
            for i in 2:
                a.legs[i][0].rotation=Vector3.ZERO
                a.legs[i][1].rotation=Vector3.ZERO
                a.arms[i][1].rotation=Vector3.ZERO
                if mode!="A":a.legs[i][2].rotation=Vector3.ZERO
        draw_time(.06+t0)
        if mode!="A":startle(t0,mini(f,71))
        if mode=="C":perform(sec)
        if sec>2.99:
            for i in dust.size():
                dust[i].position=Vector3(-.45+1.26*sin(i*4.1+(sec+.06)*.48),fposmod(i*.337+(sec+.06)*.32,2.51),.44+.43*cos(i*1.73))
        var pushin=beat(sec,2.14,3.79)
        shoot(71,Vector3(.19,1.17+.257*pushin,.316),Vector3(.176,.243,4.84),.048*beat(sec,.11,1.51)+.216*pushin)
        if opts.size()>2:continue
        await RenderingServer.frame_post_draw
        if get_viewport().get_texture().get_image().save_png(opts[0].path_join("%04d.png"%f))!=OK:
            get_tree().quit(1)
            return
    print("MOCAP_OK ",mode," 120")
    get_tree().quit()

var sparks=[]
func prepare_faces():
    for a in [h,king]:
        a.gaze=[]
        for i in 2:
            var side=i*2-1
            a.eyes[i][0].visible=false
            var socket=group(a.head,Vector3(side*.122,.021,.251))
            ball(socket,Vector3.ZERO,Vector3(.144,.171,.027),"31182a")
            ball(socket,Vector3(0,-.004,.004),Vector3(.131,.154,.028),"fff7e8",.11)
            var iris=group(socket,Vector3(0,0,.019))
            ball(iris,Vector3.ZERO,Vector3(.081,.113,.014),"733329")
            ball(iris,Vector3(0,.005,.004),Vector3(.073,.095,.015),"21172c")
            ball(iris,Vector3(-.016,.031,.012),Vector3(.031,.031,.008),"ffffff",.7)
            ball(iris,Vector3(.018,-.019,.012),Vector3(.013,.013,.006),"ffdcb7",.5)
            a.gaze.append([socket,iris])
        a.smile.hide()
        a.lip=group(a.head,Vector3(0,-.119,.255))
        a.mouth.hide()
        ball(a.lip,Vector3.ZERO,Vector3(.151,.138,.025),"502037")
        ball(a.lip,Vector3(0,.002,.004),Vector3(.132,.122,.023),"291328")
        ball(a.lip,Vector3(0,-.034,.015),Vector3(.089,.043,.009),"ff7774")
        ball(a.lip,Vector3(0,.036,.015),Vector3(.094,.033,.009),"fff6da",.18)
    for i in 26:
        sparks.append(box(self,Vector3.ZERO,Vector3.ONE*.015,"ffce69",1.6))

func emote(a,x,y,wide,shut,jaw,tilt,one):
    a.smile.hide()
    a.mouth.hide()
    for i in 2:
        var side=i*2-1
        var socket=a.gaze[i][0]
        var iris=a.gaze[i][1]
        socket.scale.y=maxf(.071,(.76+.37*wide+side*.09*one)*(1.-shut))
        socket.get_child(1).visible=shut<.73
        iris.visible=shut<.73
        iris.position=Vector3(.026*x-.003*side,.02*y,.019)
        iris.scale=Vector3.ONE*(1.-.21*wide)
        var brow=a.eyes[i][1]
        brow.scale=Vector3(.128,.028,.021)
        brow.position.y=.115+.034*wide+.018*one*side-.026*shut
        brow.rotation.z=side*tilt-.13*one
    a.lip.scale=Vector3(.64+.47*jaw+.27*abs(one),.115+1.01*jaw,1.)
    a.lip.position.x=one*.027
    a.lip.rotation.z=.16*one
    for j in [2,3]:a.lip.get_child(j).visible=jaw>.16

func pulse(t,l,r,u,v):
    return beat(t,l,r)*(1.-beat(t,u,v))

func perform(t):
    var flinch=pulse(t,1.29,1.56,2.11,2.8)
    var gasp=pulse(t,1.43,1.71,2.36,2.92)
    var dip=pulse(t,2.78,3.14,3.45,3.76)
    var glance=pulse(t,2.66,2.76,3.34,3.44)
    var wary=beat(t,3.48,3.93)
    var up=beat(t,.39,.61)
    var blink=pulse(t,.23,.31,.32,.44)+pulse(t,1.24,1.32,1.34,1.46)+pulse(t,2.38,2.46,2.48,2.59)+pulse(t,4.06,4.12,4.16,4.26)
    var clear_face=1.-beat(t,1.42,1.95)
    h.root.position.x+=.175*clear_face
    h.body.rotation.x=lerpf(h.body.rotation.x,.08*(1.-up),clear_face*.88)
    h.head.rotation.y=.36-.16*dip+.09*flinch-.09*wary
    h.head.rotation.x=.19*(1.-up)-.17*flinch+.31*dip-.065*wary
    h.head.rotation.z+=.11*dip-.11*wary
    h.body.rotation.x+=.08*dip-.06*wary
    h.body.position.y+=.012*sin(t*5.)-.062*pulse(t,1.81,1.96,1.97,2.2)
    emote(h,-.91+.29*glance,-.91*glance+.09*up-.68*flinch-.46*(1.-up),.21+.27*up+.52*flinch-.34*dip,blink,.03+.19*up+.76*gasp-.16*dip-.16*wary,-.27*flinch+.19*dip,.86*wary)
    var out=beat(t,.16,.74)
    var ask=pulse(t,.58,.94,1.44,1.9)
    var cock=beat(t,3.1,3.69)
    var reply=pulse(t,3.79,3.98,4.18,4.36)
    var sleepy=1.-beat(t,.31,.53)+pulse(t,1.64,1.72,1.77,1.88)+pulse(t,3.,3.08,3.12,3.24)
    king.head.rotation.y=-.53*out+.07*cock
    king.head.rotation.x=.18*(1.-out)-.12*ask+.16*reply
    king.head.rotation.z+=.17*cock-.07*reply
    king.body.rotation.x+=.11*reply
    emote(king,.91*out,.25-.61*pulse(t,2.87,2.95,3.22,3.34),.23+.73*ask+.29*reply,sleepy,.04+.7*ask+.22*flinch+.42*reply,-.22*ask+.22*flinch,-.94*cock)
    for i in 2:
        var side=i*2-1
        var reach_up=pulse(t,1.38,1.72,2.05,2.78)
        var w=reach_up*.9+beat(t,2.53,3.03)*.77
        var high=Vector3(-.86,0,side*1.29)
        var low=Vector3(-.25,0,side*.25)
        h.arms[i][0].quaternion=h.arms[i][0].quaternion.slerp(Quaternion.from_euler(low.lerp(high,reach_up)),w)
        h.arms[i][1].quaternion=h.arms[i][1].quaternion.slerp(Quaternion(Vector3.RIGHT,-.51-1.21*reach_up),w)
    if t>2.3:arm(king,1,-.51-.28*cock,.19+.42*cock,-.61-.86*cock)
    for i in sparks.size():
        var u=clampf((t-.34-.015*(i%9))/1.25,0.,1.)
        var node=sparks[i]
        node.visible=u>0. and u<1.
        node.position=Vector3(-.37+cos(i*2.4)*u*1.27,.39+.08*(i%4)+u*(2.3+.4*(i%5))-2.1*u*u,.56+.51*u*sin(i*2.4))
        node.rotation.z=i+t*4.
        node.scale=Vector3(.022,.037,.016)*maxf(.01,sin(PI*u))
