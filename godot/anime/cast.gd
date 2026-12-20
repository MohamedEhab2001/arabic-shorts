extends Node3D
const CAST=["Nour","Amm","Ziad"]
const FPS=24
const FRAMES=240
var actors=[]
var outline=ShaderMaterial.new()
var clock=0.0
var paused=false
var camera:Camera3D
var view=0
var output="res://renders/"
var invalid=false
var batch=false

func check(ok,label):
    if not ok:
        invalid=true
        push_error(label)

func paint(c):
    var m=StandardMaterial3D.new()
    m.albedo_color=Color(c)
    m.diffuse_mode=BaseMaterial3D.DIFFUSE_TOON
    m.specular_mode=BaseMaterial3D.SPECULAR_DISABLED
    m.roughness=.6
    return m

func shape(parent,mesh,p,c):
    var o=MeshInstance3D.new()
    o.mesh=mesh
    o.position=p
    o.material_override=paint(c)
    parent.add_child(o)
    return o

func block(p,sz,c):
    var m=BoxMesh.new()
    m.size=sz
    return shape(self,m,p,c)

func cup(parent):
    var node=Node3D.new()
    parent.add_child(node)
    var shell=CylinderMesh.new()
    shell.top_radius=.046
    shell.bottom_radius=.038
    shell.height=.099
    shape(node,shell,Vector3.ZERO,"18a8a8")
    var lip=CylinderMesh.new()
    lip.top_radius=.042
    lip.bottom_radius=.042
    lip.height=.002
    shape(node,lip,Vector3(0,.05,0),"4e271f")
    var ring=TorusMesh.new()
    ring.inner_radius=.026
    ring.outer_radius=.041
    shape(node,ring,Vector3(.054,0,0),"ffbc57").rotation.x=PI/2
    return node

func spawn(i):
    var root=load("res://models/"+CAST[i]+".glb").instantiate()
    add_child(root)
    root.position.x=(i-1)*1.32
    var s=root.find_children("*","Skeleton3D",true,false)[0]
    var face
    for o in root.find_children("*","MeshInstance3D",true,false):
        if o.get_blend_shape_count()>0: face=o
        for k in range(o.mesh.get_surface_count()):
            var source=o.mesh.surface_get_material(k)
            var m=source.duplicate()
            m.diffuse_mode=BaseMaterial3D.DIFFUSE_TOON
            m.specular_mode=BaseMaterial3D.SPECULAR_DISABLED
            m.roughness=.68
            m.cull_mode=BaseMaterial3D.CULL_DISABLED
            if source.resource_name in ["Hair","Shoe","denim","Jacket","Skin","ivory","Stache"]:
                m.next_pass=outline
            o.set_surface_override_material(k,m)
    var ids={}
    var rest={}
    for j in range(s.get_bone_count()):
        var n=s.get_bone_name(j).trim_prefix("mixamorig_")
        ids[n]=j
        rest[n]=s.get_bone_global_rest(j)
    check(ids.size()==67 and face.get_blend_shape_count()==12,CAST[i]+" rig")
    var a={"foot_err":0.,"root":root,"s":s,"id":ids,"rest":rest,"face":face,"cup":cup(root),"index":i}
    var palm=rest.LeftHand.origin
    var up=(rest.LeftHandIndex1.origin-rest.LeftHandPinky1.origin).normalized()
    var fwd=rest.LeftHandMiddle1.origin-palm
    var right=up.cross(fwd).normalized()
    a.grip_basis=Basis(right,up,right.cross(up)).inverse()
    a.factor=rest.LeftArm.origin.y/1.28
    a.home=Vector3(.265,rest.LeftArm.origin.y-.31*a.factor,(.327 - [.009,0.,.055][i])*a.factor)
    a.table=block(root.position+a.home-Vector3(0,.068,.0),Vector3(.279,.036,.219),"b96238")
    block(root.position+Vector3(.265,(a.home.y-.086)/2,a.home.z),Vector3(.07,a.home.y-.086,.07),"733c37")
    actors.append(a)

func scene():
    var shader=Shader.new()
    shader.code="""shader_type spatial;
render_mode cull_front, unshaded, shadows_disabled;
void vertex(){ VERTEX += NORMAL * 0.0019; }
void fragment(){ ALBEDO = vec3(0.021,0.009,0.027); }
"""
    outline.shader=shader
    camera=Camera3D.new()
    camera.projection=Camera3D.PROJECTION_ORTHOGONAL
    camera.size=2.29
    camera.position=Vector3(0,1.02,5)
    add_child(camera)
    var env=Environment.new()
    env.background_mode=Environment.BG_COLOR
    env.background_color=Color("ead6ac")
    env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color=Color("ffeddb")
    env.ambient_light_energy=.69
    camera.environment=env
    var sun=DirectionalLight3D.new()
    sun.rotation_degrees=Vector3(-36,29,0)
    sun.shadow_enabled=true
    sun.light_energy=1.18
    add_child(sun)
    block(Vector3(0,-.058,-.4),Vector3(12,.08,8),"c59c78")
    block(Vector3(0,1.6,-2),Vector3(12,3.4,.04),"48566d")
    for i in range(3):
        var x=(i-1)*1.32
        block(Vector3(x,1.11,-1.97),Vector3(1.30,2.2,.04),["f5bc83","79c3be","b6a7da"][i])
        block(Vector3(x,.11,-1.91),Vector3(1.30,.22,.05),"293047")
        var label=Label3D.new()
        label.text=["01   NOUR","02   AMM","03   ZIAD"][i]
        label.position=Vector3(x,.132,-1.84)
        label.font_size=48
        label.outline_size=0
        label.pixel_size=.00145
        add_child(label)
        spawn(i)

# Absolute global rotations in skeleton space. Limb lengths come from each VRoid rig.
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

func act(a,t):
    var s=a.s
    s.reset_bone_poses()
    var swing=sin(PI*min(t/.4,6.)-PI*.5)*smoothstep(0.,.35,t)*(1.-smoothstep(2.02,2.4,t))
    var talk=smoothstep(2.37,2.63,t)*(1.-smoothstep(4.04,4.31,t))
    var shock=smoothstep(4.29,4.53,t)*(1.-smoothstep(5.3,5.91,t))
    var reach=smoothstep(5.65,6.73,t)*(1.-smoothstep(9.17,9.95,t))
    var grip=smoothstep(6.59,6.94,t)*(1.-smoothstep(8.96,9.32,t))
    var lift=smoothstep(6.97,7.77,t)*(1.-smoothstep(8.12,8.94,t))
    var f=a.factor
    feet(a,t)
    pose(a,"Spine2",Quaternion(Vector3.UP,.11*swing-.12*reach)*Quaternion(Vector3.RIGHT,-.15*shock))
    pose(a,"Head",Quaternion(Vector3.UP,.17*talk*sin(t*4)+.31*reach)*Quaternion(Vector3.RIGHT,.08*talk*sin(t*10)-.185*shock+.28*reach-.15*lift))
    s.set_bone_pose_scale(a.id.Head,Vector3.ONE*1.32)
    var phoneme=(t-2.42)*4.8
    for j in range(4):
        weight(a,["viseme_aa","viseme_O","viseme_E","viseme_PP"][j],talk*max(0,cos((phoneme-j)*PI/2)))
    for side in ["Left","Right"]:
        weight(a,"eyeBlink"+side,max(0,1.-abs(fmod(t+.36,2.85)-1.54)*11))
        weight(a,"eyeWide"+side,shock*.95)
        weight(a,"mouthSmile"+side,.14*(1.-shock)+.26*talk)
    weight(a,"browInnerUp",shock+.28*talk)
    weight(a,"jawOpen",shock*.57)
    var top=a.rest.LeftArm.origin.y
    var right=Vector3(-.285*f,top-.42*f,(.088+.166*swing)*f)
    right=right.lerp(Vector3(-.37,top-.117+.045*sin(11*t),.265*f),talk)
    right=right.lerp(Vector3(-.456,top+.026,.206),shock)
    var rq=arm(a,"Right",right,Vector3(-.46,-1,-.33))
    pose(a,"RightHand",rq)
    var left=Vector3(.285*f,top-.42*f,(.088-.166*swing)*f)
    left=left.lerp(Vector3(.447,top+.012,.206),shock)
    var goal=a.home+Vector3(-.174,.26*f,.026)*lift
    var offset=Vector3(-.103,.022*f,.082*f)
    left=left.lerp(goal-offset,reach)
    var lq=arm(a,"Left",left,Vector3(.59,-1,-.19))
    var wrist=lq.slerp(a.grip_basis.get_rotation_quaternion(),reach).normalized()
    pose(a,"LeftHand",wrist)
    for finger in ["Index","Middle","Ring","Pinky"]:
        for j in range(1,4):
            pose(a,"LeftHand"+finger+str(j),Quaternion(Vector3.UP,-grip*[.36,1.39,2.42][j-1])*wrist)
    for j in range(1,4):
        pose(a,"LeftHandThumb"+str(j),Quaternion(Vector3.RIGHT,.61*grip)*wrist)
    var anchor=pos(a,"LeftHand")+offset
    a.cup.position=a.home.lerp(anchor,grip)
    a.err=anchor.distance_to(goal)
    a.lift=a.cup.position.y-a.home.y

func sample_at(t):
    for a in actors: act(a,t)
    if view==0:
        camera.position=Vector3(0,1.,5)
        camera.size=2.29
    else:
        var a=actors[view-1]
        camera.position=Vector3(a.root.position.x,a.rest.Head.origin.y+.004,5)
        camera.size=.97

func verify():
    var results=[]
    for a in actors:
        results.append({"actor":CAST[a.index],"bones":a.id.size(),"morphs":a.face.get_blend_shape_count(),"step_m":0.,"talk":0.,"shock":0.,"lift_m":0.,"max_offset_error_mm":0.,"curl_rad":0.})
    for frame in range(FRAMES):
        var t=frame/float(FPS)
        sample_at(t)
        for a in actors:
            var m=results[a.index]
            m.max_ankle_target_mm=a.foot_err*1000
            if t<2.4:m.step_m=max(m.step_m,abs(pos(a,"LeftFoot").z-pos(a,"RightFoot").z))
            if t>2.4 and t<4.3:m.talk=max(m.talk,a.face.get_blend_shape_value(a.face.find_blend_shape_by_name("viseme_aa")))
            if t>4.4 and t<5.6:m.shock=max(m.shock,a.face.get_blend_shape_value(a.face.find_blend_shape_by_name("jawOpen")))
            if t>=7 and t<8.9:
                m.lift_m=max(m.lift_m,a.lift)
                m.max_offset_error_mm=max(m.max_offset_error_mm,a.err*1000)
                var j=a.id.LeftHandMiddle2
                m.curl_rad=max(m.curl_rad,a.s.get_bone_pose_rotation(j).angle_to(a.s.get_bone_rest(j).basis.get_rotation_quaternion()))
            for j in range(a.s.get_bone_count()):
                check(a.s.get_bone_global_pose(j).is_finite(),"nonfinite")
    for m in results:
        print(m)
        check(m.step_m>.22 and m.max_ankle_target_mm<3 and m.talk>.8 and m.shock>.45 and m.lift_m>.19 and m.max_offset_error_mm<3 and m.curl_rad>.65,m.actor)
    var file=FileAccess.open(output+"checks.json",FileAccess.WRITE)
    file.store_string(JSON.stringify(results,"  "))
    file.close()
    get_tree().quit(1 if invalid else 0)

func _ready():
    scene()
    DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(output))
    var args=OS.get_cmdline_user_args()
    if "--check" in args:
        batch=true
        verify()
        return
    if "--render" not in args:
        sample_at(0.)
        return
    batch=true
    if DisplayServer.get_name()=="headless":
        get_tree().quit(3)
        return
    var folder=output+"frames/"
    DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(folder))
    for i in range(FRAMES):
        sample_at(i/float(FPS))
        await RenderingServer.frame_post_draw
        var img=get_viewport().get_texture().get_image()
        if img.save_png(folder+"%03d.png"%i)!=OK:
            get_tree().quit(4)
            return
    for i in range(3):
        view=i+1
        for t in [3.16,4.85,7.95]:
            sample_at(t)
            await RenderingServer.frame_post_draw
            check(get_viewport().get_texture().get_image().save_png(output+CAST[i]+"-%.2f.png"%t)==OK,"still")
    print(RenderingServer.get_video_adapter_name())
    get_tree().quit(1 if invalid else 0)

func _process(delta):
    if batch or paused:return
    clock=fmod(clock+delta,10.)
    sample_at(clock)

func _unhandled_key_input(e):
    if batch or not e.pressed:return
    if e.keycode==KEY_SPACE:paused=not paused
    if e.keycode>=KEY_0 and e.keycode<=KEY_3:view=e.keycode-KEY_0
    if e.keycode==KEY_R:clock=0.
    sample_at(clock)
