extends RefCounted

# Absolute frames allow the actor to pause independently of the rest of the world.
static func window(t,start,end,ramp=.36):
    return smoothstep(start,start+ramp,t)*(1.-smoothstep(end-ramp,end,t))

static func play(actor,role,lines,t,mood,strength,gesture,yaw,pitch,tilt,walk=-1.,speech_time=-1.):
    var clock=t if speech_time<0 else speech_time
    var local=-1.
    var line_end=0.
    for line in lines:
        if line[2]==role and clock>=line[0] and clock<line[1]:
            actor.cues=line[4]
            line_end=line[1]
            local=clock-line[0]
            break
    # Keep emotional expressions independent from the demo's arms-up shock pose.
    actor.sample(t,"" if mood=="Shock" else mood,strength,local,walk,gesture)
    if mood=="Shock":
        actor.pose_face(mood,strength,maxf(0.,1.-absf(fmod(t+.36,2.85)-1.54)*11.),local)
    # A loose hand at rest, easing open when gesturing.
    for side in ["Left","Right"]:
        var rig=actor.a
        var hand=side+"Hand"
        var q=(rig.s.get_bone_global_pose(rig.id[hand]).basis*rig.rest[hand].basis.inverse()).get_rotation_quaternion()
        var axis=q*(rig.rest[hand+"Index1"].origin-rig.rest[hand+"Pinky1"].origin).normalized()
        var relax=(.39+.025*sin(t*3.))*(1.-gesture if side=="Right" else 1.)
        for k in 4:
            var finger=["Index","Middle","Ring","Pinky"][k]
            for j in range(1,4):
                var bend=relax*(.78+.11*k)*[.61,1.47,1.94][j-1]
                actor.pose(rig,hand+finger+str(j),Quaternion(axis,(-1. if side=="Left" else 1.)*bend)*q)
    var nod=.028*sin(local*8.)*smoothstep(0.,.16,local)*(1.-smoothstep(line_end-.20,line_end,clock)) if local>=0. else 0.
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
