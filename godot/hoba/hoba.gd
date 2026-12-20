extends Node3D
const MOODS=["Smirk","Shock","Doubt","Anger","Laugh"]
var a={}
var cues=[]
var valid=true
var audio=AudioStreamPlayer.new()

var playing_line=false
var selected_mood="Smirk"
var selected_amount=.6
signal line_ended

func _ready():
    var root=$Model
    var s=root.find_children("*","Skeleton3D",true,false)[0]
    var face
    for o in root.find_children("*","MeshInstance3D",true,false):
        if o.get_blend_shape_count()>0:face=o
        for k in o.mesh.get_surface_count():
            var m=o.get_active_material(k).duplicate()
            m.diffuse_mode=BaseMaterial3D.DIFFUSE_TOON
            m.specular_mode=BaseMaterial3D.SPECULAR_DISABLED
            m.cull_mode=BaseMaterial3D.CULL_DISABLED
            o.set_surface_override_material(k,m)
    var ids={}
    var rest={}
    for j in s.get_bone_count():
        var n=s.get_bone_name(j).trim_prefix("mixamorig_")
        ids[n]=j
        rest[n]=s.get_bone_global_rest(j)
    a={"foot_err":0.,"root":root,"s":s,"id":ids,"rest":rest,"face":face}
    a.factor=rest.LeftArm.origin.y/1.28
    add_child(audio)
    audio.finished.connect(_finish)
    sample(0.)

func _finish():
    playing_line=false
    pose_face(selected_mood,selected_amount,0.,-1.)
    line_ended.emit()

func speak(wav_path,cue_path,mood="Smirk",amount=.6,autoplay=true):
    var clip=AudioStreamWAV.load_from_file(wav_path)
    if not clip or not load_cues(cue_path,clip.get_length()):return false
    audio.stream=clip
    selected_mood=mood
    selected_amount=amount
    playing_line=autoplay
    if autoplay:audio.play()
    return true

func _process(delta):
    if playing_line:
        var t=maxf(0.,audio.get_playback_position()+AudioServer.get_time_since_last_mix()-AudioServer.get_output_latency())
        sample(t,selected_mood,selected_amount,t)

func load_cues(path,duration):
    var data=JSON.parse_string(FileAccess.get_file_as_string(path))
    if not data is Dictionary or not data.get("mouthCues") is Array:return false
    var last=0.
    for c in data.mouthCues:
        if not c is Dictionary or not c.get("value") in ["A","B","C","D","E","F","G","H","X"]:return false
        if typeof(c.get("start")) not in [TYPE_INT,TYPE_FLOAT] or typeof(c.get("end")) not in [TYPE_INT,TYPE_FLOAT]:return false
        if c.start<last or c.end<=c.start or c.end>duration+.1:return false
        last=c.end
    if not data.mouthCues.size():return false
    cues=data.mouthCues
    return true

func pose_face(mood,amount,blink,t):
    var speech={}
    var total=0.
    if t>=0.:
        var lo=0
        var hi=cues.size()
        while lo<hi:
            var mid=(lo+hi)>>1
            if cues[mid].end<t-.035:lo=mid+1
            else:hi=mid
        for j in range(lo,cues.size()):
            var c=cues[j]
            if c.start>t+.035:break
            if c.value=="X":continue
            var v=smoothstep(c.start-.035,c.start+.035,t)-smoothstep(c.end-.035,c.end+.035,t)
            speech[c.value]=speech.get(c.value,0.)+v
            total+=v
    for key in "ABCDEFGH":weight(a,"viseme_"+key,speech.get(key,0.))
    weight(a,"Blink",blink)
    for key in MOODS:
        var val=clampf(amount,0.,1.) if key==mood else 0.
        weight(a,key,val*(1.-total)*(1.-blink))
        weight(a,"Upper_"+key,val*total*(1.-blink))

func check(ok,what):
    if not ok:
        valid=false
        push_error(what)

func pose(a,n,delta):
    var s=a.s
    var j=a.id[n]
    var par=s.get_bone_parent(j)
    var parent_q=Quaternion.IDENTITY if par<0 else s.get_bone_global_pose(par).basis.get_rotation_quaternion()
    s.set_bone_pose_rotation(j,(parent_q.inverse()*delta*a.rest[n].basis.get_rotation_quaternion()).normalized())

func point(a,n,child,dir):
    var orig=(a.rest[child].origin-a.rest[n].origin).normalized()
    pose(a,n,Quaternion(orig,dir.normalized()))

func pos(a,n):
    return a.s.get_bone_global_pose(a.id[n]).origin

func arm(a,side,target,pole):
    var upper=side+"Arm"
    var lower=side+"ForeArm"
    var hand=side+"Hand"
    var d=target-pos(a,upper)
    var l1=a.rest[upper].origin.distance_to(a.rest[lower].origin)
    var l2=a.rest[lower].origin.distance_to(a.rest[hand].origin)
    var dist=clamp(d.length(),abs(l1-l2)+.001,l1+l2-.001)
    d=d.normalized()
    var along=(l1*l1-l2*l2+dist*dist)/(2*dist)
    var elbow=d*along+(pole-d*d.dot(pole)).normalized()*sqrt(max(0,l1*l1-along*along))
    point(a,upper,lower,elbow)
    point(a,lower,hand,d*dist-elbow)
    return Quaternion((a.rest[hand].origin-a.rest[lower].origin).normalized(),(d*dist-elbow).normalized())

func weight(a,k,v):
    var j=a.face.find_blend_shape_by_name(k)
    if j>=0:a.face.set_blend_shape_value(j,clamp(v,0,1))
    else: check(false,k)

# Alternate planted feet. Targets are fixed in world space in the stance phase.
func feet(a,t):
    var phase=clamp(t/.4,0.,6.)
    var index=min(5,int(phase))
    var u=phase-index
    var step=.285*a.factor
    var travel=5*step
    var path=phase-smoothstep(4.,6.,phase)
    var world_z=-travel+step*path
    a.root.position.z=world_z
    var wave=sin(phase*PI)
    var pelvis=a.rest.Hips.origin
    var aim=[]
    var height=0.
    for side in ["Left","Right"]:
        var side_index=0 if side=="Left" else 1
        var moving=index%2==side_index
        var base=index if not moving else max(0,index-1)
        var land=min(5,index+1)
        var dist=lerpf(float(base),float(land),smoothstep(0.,1.,u)) if moving else float(base)
        var foot=a.rest[side+"Foot"].origin
        foot.x=a.rest[side+"UpLeg"].origin.x*1.08
        foot.z+=dist*step-travel-world_z
        var rise=sin(PI*u) if moving else 0.
        foot.y+=.081*rise*a.factor
        var hip=a.rest[side+"UpLeg"].origin
        var knee=a.rest[side+"Leg"].origin
        var l1=hip.distance_to(knee)
        var l2=knee.distance_to(a.rest[side+"Foot"].origin)
        var allowed=sqrt(max(0.,pow(l1+l2-.005,2)-pow(foot.z-hip.z,2)-.002))
        height=min(height,foot.y+allowed-hip.y)
        aim.append([side,foot,l1,l2,rise])
    a.s.set_bone_pose_position(a.id.Hips,pelvis+Vector3(-.018*wave,height-.004,0))
    for item in aim:
        var side=item[0]
        var v=item[1]-pos(a,side+"UpLeg")
        var d=v.normalized()
        var l1=item[2]
        var l2=item[3]
        var along=(l1*l1-l2*l2+v.length_squared())/(2*v.length())
        var pole=Vector3.BACK
        var joint=d*along+(pole-d*d.dot(pole)).normalized()*sqrt(max(0,l1*l1-along*along))
        point(a,side+"UpLeg",side+"Leg",joint)
        point(a,side+"Leg",side+"Foot",v-joint)
        pose(a,side+"Foot",Quaternion(Vector3.RIGHT,.17*item[4]))
        a.foot_err=max(a.foot_err,pos(a,side+"Foot").distance_to(item[1]))

# Time is absolute. Negative walk_time keeps both feet planted.
func sample(t,mood="Smirk",amount=.6,speech_time=-1.,walk_time=-1.,gesture=0.,grip=0.):
    var s=a.s
    s.reset_bone_poses()
    var phase=2.4 if walk_time<0. else clampf(walk_time,0.,2.4)
    feet(a,phase)
    var swing=sin(PI*phase/.4-PI*.5)*smoothstep(0.,.35,phase)*(1.-smoothstep(2.02,2.4,phase))
    var shock=amount if mood=="Shock" else 0.
    pose(a,"Spine2",Quaternion(Vector3.UP,.095*swing-.075*gesture)*Quaternion(Vector3.RIGHT,-.1*shock+.016*sin(t*3)))
    pose(a,"Head",Quaternion(Vector3.UP,-.13+.093*sin(t*2.7))*Quaternion(Vector3.RIGHT,.036*sin(t*5)-.105*shock)*Quaternion(Vector3.BACK,.058*gesture))
    var blink=max(0.,1.-abs(fmod(t+.36,2.85)-1.54)*11)
    pose_face(mood,amount,blink,speech_time)
    var top=a.rest.LeftArm.origin.y
    for side in ["Left","Right"]:
        var sign_side=1. if side=="Left" else -1.
        var goal=Vector3((.326 if side=="Right" else .289)*sign_side,top-.427,.102-.153*sign_side*swing)
        if side=="Right":goal=goal.lerp(Vector3(-.365,top-.064+.045*sin(t*6.),.26),gesture)
        goal=goal.lerp(Vector3(.453*sign_side,top+.012,.206),shock)
        var q=arm(a,side,goal,Vector3(.54*sign_side,-1.,-.23))
        pose(a,side+"Hand",q)
        var curl=.11+.86*grip if side=="Left" else .12*(1.-gesture)
        for finger in ["Index","Middle","Ring","Pinky"]:
            for j in range(1,4):
                pose(a,side+"Hand"+finger+str(j),Quaternion(q*Vector3.BACK,-sign_side*curl*[.41,1.41,2.32][j-1])*q)
        for j in range(1,4):
            pose(a,side+"HandThumb"+str(j),Quaternion(q*Vector3.RIGHT,.51*curl)*q)
