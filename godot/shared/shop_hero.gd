extends "res://hoba.gd"

func _init():
    var body=preload("res://Hoba.glb").instantiate()
    body.name="Model"
    add_child(body)

# Six alternating contacts. Root travel eases through the first and last steps.
# Ankle targets stay fixed in shop space while each foot is bearing weight.
func feet(rig,t):
    var phase=clampf(t/.4,0.,6.)
    var step=min(5,int(phase))
    var u=phase-step
    var stride=.29
    var travel=phase-.5
    if phase<1.:travel=.5*phase*phase
    elif phase>5.:travel=5.-.5*pow(6.-phase,2)
    rig.root.position.z=(travel-5.)*stride
    var moving=smoothstep(0.,.85,phase)*(1.-smoothstep(5.,6.,phase))
    var sway=sin(phase*PI)
    var pelvis=rig.rest.Hips.origin
    var lift=.010-moving*(.018+.016*cos(TAU*phase))
    rig.s.set_bone_pose_position(rig.id.Hips,pelvis+Vector3(-.029*sway*moving,lift,0))
    pose(rig,"Hips",Quaternion(Vector3.UP,.083*cos(PI*phase)*moving)*Quaternion(Vector3.BACK,-.025*sway*moving))
    pose(rig,"Spine",Quaternion(Vector3.RIGHT,.046*moving))
    for side in ["Left","Right"]:
        var sign_x=1. if side=="Left" else -1.
        var swing=step%2==(0 if side=="Left" else 1)
        var p=smoothstep(.04,.96,u) if swing else 0.
        var contact=lerpf(maxi(0,step-1),mini(step+1,5),p) if swing else step
        var arc=sin(PI*p)
        var upper=side+"UpLeg"
        var lower=side+"Leg"
        var foot=side+"Foot"
        var ankle=rig.rest[foot].origin
        ankle.x=sign_x*(.105+.009*arc)
        ankle.z+=(contact-travel)*stride
        ankle.y+=.017+.071*arc
        var bone=pos(rig,upper)
        var d=ankle-bone
        var l1=rig.rest[upper].origin.distance_to(rig.rest[lower].origin)
        var l2=rig.rest[lower].origin.distance_to(rig.rest[foot].origin)
        var length=clampf(d.length(),abs(l1-l2)+.0001,l1+l2-.0001)
        d=d.normalized()
        var along=(l1*l1-l2*l2+length*length)/(2*length)
        var forward=Vector3(.09*sign_x,0,1)
        var knee=d*along+(forward-d*d.dot(forward)).normalized()*sqrt(maxf(0.,l1*l1-along*along))
        point(rig,upper,lower,knee)
        point(rig,lower,foot,d*length-knee)
        pose(rig,foot,Quaternion(Vector3.RIGHT,.215*sin(TAU*p)*arc))
        rig.foot_err=maxf(rig.foot_err,pos(rig,foot).distance_to(ankle))
