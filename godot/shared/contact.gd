extends RefCounted

# Cubic timing, absolute times in seconds. Each key describes a contact in world units.
static func path(t,keys):
    for i in range(1,keys.size()):
        if t<=keys[i][0]:
            return keys[i-1][1].lerp(keys[i][1],smoothstep(keys[i-1][0],keys[i][0],t))
    return keys[-1][1]

static func head(actor,local):
    var r=actor.a
    var q=r.s.get_bone_global_pose(r.id.Head)
    var turn=(q.basis*r.rest.Head.basis.inverse()).orthonormalized()
    return r.s.global_transform*Transform3D(turn,q.origin+turn*local)

# Approach from a specified direction, compensating for the palm or extended index.
# Return the solved contact so hand-held props follow any reach limit.
static func hand(actor,side,target,direction,amount,grip=.5,pointing=false):
    var r=actor.a
    var name=side+"Hand"
    var sign_x=1. if side=="Left" else -1.
    var wrist=r.rest[name].origin
    var offset=r.rest[name+"Middle1"].origin-wrist
    if pointing:
        offset=r.rest[name+"Index3"].origin-wrist
        offset+=(r.rest[name+"Index3"].origin-r.rest[name+"Index2"].origin).normalized()*.018
    var q=Quaternion(offset.normalized(),(r.s.global_basis.inverse()*direction).normalized())
    var old=(r.s.get_bone_global_pose(r.id[name]).basis*r.rest[name].basis.inverse()).get_rotation_quaternion()
    var aim=actor.pos(r,name).lerp(r.s.to_local(target)-q*offset,amount)
    actor.arm(r,side,aim,Vector3(.71*sign_x,-1.,-.24))
    q=old.slerp(q,amount)
    actor.pose(r,name,q)
    var axis=q*(r.rest[name+"Index1"].origin-r.rest[name+"Pinky1"].origin).normalized()
    for finger in ["Index","Middle","Ring","Pinky","Thumb"]:
        for j in range(1,4):
            var f=name+finger+str(j)
            var curl=grip*[.48,1.45,2.18][j-1]
            if pointing and finger=="Index":curl=0.
            if finger=="Thumb":curl=.33*grip
            var current=(r.s.get_bone_global_pose(r.id[f]).basis*r.rest[f].basis.inverse()).get_rotation_quaternion()
            actor.pose(r,f,current.slerp(Quaternion(axis,-sign_x*curl)*q,amount))
    return r.s.to_global(actor.pos(r,name)+q*offset)

static func leg(actor,side,ankle,roll):
    var r=actor.a
    var top=side+"UpLeg"
    var mid=side+"Leg"
    var foot=side+"Foot"
    var v=ankle-actor.pos(r,top)
    var a=r.rest[top].origin.distance_to(r.rest[mid].origin)
    var b=r.rest[mid].origin.distance_to(r.rest[foot].origin)
    var length=clampf(v.length(),abs(a-b)+.001,a+b-.001)
    var d=v.normalized()
    var k=(length*length+a*a-b*b)/(2*length)
    var knee=d*k+(Vector3.BACK-d*d.z).normalized()*sqrt(maxf(0.,a*a-k*k))
    actor.point(r,top,mid,knee)
    actor.point(r,mid,foot,d*length-knee)
    actor.pose(r,foot,Quaternion(Vector3.RIGHT,roll))

# Advance along the camera axis. Contact phase has a stationary foot, then heel lift and recovery.
static func run(actor,t,period,speed,tool=false):
    var r=actor.a
    var u=t/period
    var weight=smoothstep(0.,.28,t)
    var hips=r.rest.Hips.origin
    var bounce=.058*pow(sin(PI*u),2)
    r.s.set_bone_pose_position(r.id.Hips,hips+Vector3(.021*sin(PI*u),-.079+bounce,0)*weight)
    actor.pose(r,"Spine2",Quaternion(Vector3.RIGHT,.29*weight)*Quaternion(Vector3.UP,.17*weight*cos(PI*u)))
    for side in ["Left","Right"]:
        var sign_x=1. if side=="Left" else -1.
        var phase=fposmod(u+(0. if side=="Left" else 1.),2.)
        var recover=clampf((phase-.76)/1.24,0.,1.)
        var z=(.38-phase+2.*smoothstep(0.,1.,recover))*speed*period
        var foot=r.rest[side+"Foot"].origin
        var initial=actor.pos(r,side+"Foot")
        var arc=sin(PI*recover)
        leg(actor,side,initial.lerp(Vector3(sign_x*.107,foot.y+.017+arc*(.24-.10*recover),z),weight),weight*.78*arc)
        var drive=cos(PI*phase)
        var palm=Vector3(sign_x*.288,1.07-.19*drive,.17-.235*drive)
        if tool and side=="Right":palm=Vector3(-.31,1.35+.086*drive,.26)
        hand(actor,side,r.s.to_global(palm),actor.global_basis*Vector3(0,.44-drive,1),weight,.81)
