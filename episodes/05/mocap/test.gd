extends "res://tota.gd"

# Shot-local retargeting. All positions in the actor's root space.
var takes=JSON.parse_string(FileAccess.get_file_as_string("res://motion.json"))

func hinge(joint,lower,tip,pole,r1,r2,weight):
    var space=joint.get_parent()
    var ray=space.to_local(tip)-joint.position
    var dist=clampf(ray.length(),abs(r1-r2)+.001,r1+r2-.001)
    var axis=ray.normalized()
    var x=(r1*r1-r2*r2+dist*dist)/(2.*dist)
    var elbow=axis*x+pole.slide(axis).normalized()*sqrt(maxf(0.,r1*r1-x*x))
    var first=Quaternion(Vector3.DOWN,elbow.normalized())
    var second=Quaternion(Vector3.DOWN,first.inverse()*(axis*dist-elbow).normalized())
    joint.quaternion=joint.quaternion.slerp(first,weight)
    lower.quaternion=lower.quaternion.slerp(second,weight)

func soles(a):
    for leg in a.legs:
        var shin=leg[1]
        var foot=group(shin,Vector3(0,-.318,0))
        for n in [shin.get_child(1),shin.get_child(2)]:
            n.reparent(foot,true)
        leg.append(foot)

func capture(a,row,walking=false):
    a.body.rotation=Vector3(.071+row[0]*.62,row[1]*.62,row[2]*.78)
    a.body.position.y=.768+row[3]*.046
    for i in 2:
        var j=4+8*i
        var s=i*2-1
        var upper=Vector3(row[j+2],row[j+3],row[j+4])
        upper.x=s*maxf(.155,upper.x*s)
        var fore=Vector3(row[j+5],row[j+6],row[j+7])
        var q=Quaternion(Vector3.DOWN,upper.normalized())
        a.arms[i][0].quaternion=q
        a.arms[i][1].quaternion=Quaternion(Vector3.DOWN,(q.inverse()*fore).normalized())
        var leg=a.legs[i]
        var z=row[j+1]*(.039 if walking else .034)
        var lift=maxf(0.,row[j]-.24)*.043
        var goal=Vector3(.138*s,.087+lift,z)
        var delta=a.root.to_local(leg[0].global_position)-goal
        var max_y=sqrt(maxf(.01,.634*.634-delta.x*delta.x-delta.z*delta.z))
        a.body.position.y-=maxf(0.,delta.y-max_y)
    for i in 2:
        var leg=a.legs[i]
        var j=4+8*i
        var height=maxf(0.,row[j]-.24)*.043
        var ankle=Vector3((2*i-1)*.138,.087+height,row[j+1]*(.039 if walking else .034))
        hinge(leg[0],leg[1],a.root.to_global(ankle),a.body.basis.inverse()*Vector3.BACK,.318,.318,1.)
        leg[2].global_basis=a.root.global_basis*Basis(Vector3.RIGHT,clampf(-ankle.z*height*12.,-.18,.35))

func beat(t0,l,r):
    return smoothstep(l,r,t0)

func startle(t0,k):
    var spring=beat(t0,.56,.93)
    var grab=spring*(1.-beat(t0,1.42,1.6))
    var jump=beat(t0,1.43,1.96)
    var peak=sin(PI*jump)
    var shock=beat(t0,1.29,1.57)*(1.-beat(t0,2.23,2.89))
    var blink=beat(t0,1.26,1.34)*(1.-beat(t0,1.36,1.47))
    capture(h,takes.flinch[k])
    h.root.position=Vector3(.389+.467*jump-.042*grab,.123*peak,.687-.174*spring)
    h.root.rotation.y=-1.03+.35*shock
    h.body.rotation.x+=.161*(1.-spring)-.39*shock
    h.head.rotation=Vector3(.12-.29*shock,-.18-.29*shock,-.112*shock)
    h.mouth.scale=Vector3(.09+.071*shock,.029+.116*shock,.026)
    h.smile.visible=false
    for i in 2:
        h.eyes[i][0].scale.y=(1.+.36*shock)*(1.-.94*blink)
        h.eyes[i][1].position.y=.128+.053*shock
        var sign05=i*2-1
        var weight=.68*shock+.18*peak
        h.arms[i][0].quaternion=h.arms[i][0].quaternion.slerp(Quaternion.from_euler(Vector3(-.88,0,sign05*.86)),weight)
        h.arms[i][1].quaternion=h.arms[i][1].quaternion.slerp(Quaternion(Vector3.RIGHT,-1.43),weight)
    king.root.position=Vector3(-.35,0,.087+.23*spring)
    king.root.rotation.y=.76*beat(t0,.06,.61)+.39*spring
    king.body.rotation.x=.18*grab
    king.head.rotation=Vector3(.13-.23*spring,-.32*spring,.09*grab)
    for i in 2:
        var s=i*2-1
        arm(king,i,-.17-.34*spring,.19*s,-.29-.32*spring)
        var target=h.body.to_global(Vector3(-s*.138,.225,.218))
        hinge(king.arms[i][0],king.arms[i][1],target,Vector3(s,-.6,0),.282,.356,grab)

func street_test(t0,k):
    var x=-4.3+.68*(25.65-cut.lines[11][0])+.80*t0
    var look=beat(t0,.63,1.14)*(1.-beat(t0,2.66,3.28))
    var back=beat(t0,1.11,1.6)*(1.-beat(t0,3.18,3.88))
    for a in [king,h]:
        var hero=a==h
        capture(a,takes.stroll[k] if hero else takes.walk[k],true)
        a.root.position=Vector3(x+(.52 if hero else -.48),0,.235 if hero else .47)
        a.root.rotation.y=PI*.5
        a.head.rotation=Vector3(-.06-.16*look if not hero else .04,-.42-(1.47*back if hero else .53*look),.096*back if hero else -.068*look)
        if hero:
            a.eyes[1][1].position.y=.132+.053*back
            a.mouth.scale.y=.035+.043*back
    shoot(72,Vector3(x,1.038,.261),Vector3(.972,.26,5.034))

func embrace(t0,k):
    var close=beat(t0,.06,1.14)
    var release=beat(t0,2.13,2.91)
    var hug=beat(t0,.85,1.42)*(1.-beat(t0,2.09,2.57))
    var spread=beat(t0,.15,.71)*(1.-beat(t0,2.46,2.98))
    var squeeze=beat(t0,1.27,1.59)*(1.-beat(t0,1.84,2.13))
    for a in [king,b]:
        var s=1 if a==king else -1
        capture(a,takes.meetA[k] if a==king else takes.meetB[k])
        a.root.position=Vector3(-.16-s*(.68-.393*close+.21*release),.021,.351-.10*s*hug)
        a.root.rotation.y=s*(.92+.43*close-.37*release)
        a.body.rotation.x=.07-.11*hug+.025*squeeze
        a.body.rotation.z=-.08*hug
        a.head.rotation=Vector3(-.095+.09*hug,-s*(.16+.7*hug),s*.212*hug)
        for eye in a.eyes:eye[0].scale.y=1.-.935*beat(t0,1.07,1.24)*(1.-beat(t0,2.01,2.29))
        a.smile.visible=true
        a.mouth.scale=Vector3(.13,.073,.028)
    for a in [king,b]:
        var other=king if a==b else b
        for i in 2:
            var s=i*2-1
            var shoulder=a.arms[i][0]
            var fore=a.arms[i][1]
            var q=Quaternion.from_euler(Vector3(-1.05,0,s*1.01))
            shoulder.quaternion=shoulder.quaternion.slerp(q,spread)
            fore.quaternion=fore.quaternion.slerp(Quaternion(Vector3.RIGHT,-.51),spread)
            var dest=other.body.to_global(Vector3(-s*.243,.204+s*.092+.03*squeeze,-.134))
            hinge(shoulder,fore,dest,Vector3(s,-.24,0),.282,.356,hug)

func run():
    caption.visible=false
    var opts=OS.get_cmdline_user_args()
    var alt=opts[1]=="new"
    if alt:
        for a in [king,h,b]:soles(a)
    for f in 240:
        var scene=0 if f<72 else (1 if f<168 else 2)
        var k=f-[0,72,168][scene]
        var t0=k/24.
        for a in [king,h,b]:
            for i in 2:
                a.legs[i][0].rotation=Vector3.ZERO
                a.legs[i][1].rotation=Vector3.ZERO
                a.arms[i][1].rotation=Vector3.ZERO
                if alt:a.legs[i][2].rotation=Vector3.ZERO
        draw_time([.06,25.65,39.04][scene]+t0)
        match scene:
            0:
                shoot(71,Vector3(.19,1.116,.316),Vector3(.176,.243,4.84),.035*sin(PI*t0/3.))
                if alt:startle(t0,k)
            1:
                var x=-4.3+.68*(now-cut.lines[11][0])
                shoot(72,Vector3(x,1.038,.261),Vector3(.972,.26,5.034))
                if alt:street_test(t0,k)
            2:
                h.root.visible=false
                shoot(73,Vector3(-.11,1.124,.303),Vector3(-.26+.115*t0,.135,4.814),.125*smoothstep(0.,1.82,t0))
                if alt:embrace(t0,k)
        if opts.size()>2:continue
        await RenderingServer.frame_post_draw
        if get_viewport().get_texture().get_image().save_png(opts[0].path_join("%04d.png"%f))!=OK:
            get_tree().quit(1)
            return
    print("MOCAP_OK ",opts[1]," 240")
    get_tree().quit()
