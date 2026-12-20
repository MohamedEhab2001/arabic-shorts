extends RefCounted

# Absolute frames allow the actor to pause independently of the rest of the world.
static func window(t,start,end,ramp=.21):
    return smoothstep(start,start+ramp,t)*(1.-smoothstep(end-ramp,end,t))

static func play(actor,role,lines,t,mood,strength,gesture,yaw,pitch,tilt,walk=-1.):
    var local=-1.
    for line in lines:
        if line[2]==role and t>=line[0] and t<line[1]:
            actor.cues=line[4]
            local=t-line[0]
            break
    actor.sample(t,mood,strength,local,walk,gesture)
    var nod=.046*sin(local*11.)*smoothstep(0.,.12,local) if local>=0. else 0.
    actor.pose(actor.a,"Head",Quaternion(Vector3.UP,yaw+.024*sin(t*2.1))*Quaternion(Vector3.RIGHT,pitch+nod+.018*sin(t*4.))*Quaternion(Vector3.BACK,tilt))

static func reach(actor,side,world_target,power):
    if power<=0.:return
    var rig=actor.a
    var target=rig.s.to_local(world_target)
    var goal=actor.pos(rig,side+"Hand").lerp(target,power)
    var sign_side=1. if side=="Left" else -1.
    var q=actor.arm(rig,side,goal,Vector3(.7*sign_side,-1.,-.28))
    actor.pose(rig,side+"Hand",q)
    for finger in ["Index","Middle","Ring","Pinky","Thumb"]:
        for joint in range(1,4):
            var curl=.05 if finger=="Index" else (.29 if finger=="Thumb" else .55)
            actor.pose(rig,side+"Hand"+finger+str(joint),Quaternion(q*Vector3.BACK,-sign_side*power*joint*curl)*q)
