extends Camera3D
# Each lens stores a camera position, aim and vertical field of view.
var lenses={
    "entry":[Vector3(-.52,1.18,3.41),Vector3(-.59,.92,0),41.],
    "pair":[Vector3(0,1.46,4.68),Vector3(0,1.10,0),43.],
    "hero":[Vector3(.45,1.53,1.97),Vector3(-.55,1.302,.04),39.],
    "seller":[Vector3(-.45,1.51,1.97),Vector3(.55,1.30,.04),39.],
    "h_close":[Vector3(.40,1.54,1.66),Vector3(-.56,1.441,.03),32.],
    "s_close":[Vector3(-.40,1.54,1.66),Vector3(.56,1.405,.03),32.],
    "high":[Vector3(-.32,2.72,3.23),Vector3(-.12,1.14,.06),49.],
    "reach":[Vector3(.13,1.62,1.82),Vector3(-.32,1.224,.07),49.],
    "phone":[Vector3(-.098,1.224,.525),Vector3(-.098,1.096,.155),34.],
    "clock":[Vector3(0,1.245,.91),Vector3(0,1.245,-.26),39.],
    "book":[Vector3(.012,1.573,1.092),Vector3(.012,1.083,.512),35.]
}

func frame(t,cuts):
    var i=0
    while i+1<cuts.size() and t>=cuts[i+1][0]: i+=1
    var cut=cuts[i]
    var u=smoothstep(cut[0],cuts[i+1][0],t)
    var lens=lenses[cut[1]]
    var goal=lens[1]
    position=lens[0].lerp(goal,u*cut[2])
    position.x+=cut[3]*u
    if cut[1]=="entry":
        var follow=1.-u
        position+=Vector3(-1.51,0,-.62)*follow
        goal+=Vector3(-1.11,0,-.63)*follow
    fov=lens[2]
    look_at(goal,Vector3.UP)
    rotate_object_local(Vector3.BACK,deg_to_rad(cut[4]*u))
    return cut[1]
