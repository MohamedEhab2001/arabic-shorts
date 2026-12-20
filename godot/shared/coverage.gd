extends Camera3D
# Each lens stores a camera position, aim and vertical field of view.
var lenses={
    "pair":[Vector3(0,1.57,3.97),Vector3(0,1.29,0),43.],
    "hero":[Vector3(.12,1.56,1.37),Vector3(-.578,1.474,.038),35.],
    "seller":[Vector3(-.13,1.5,1.38),Vector3(.585,1.456,.043),35.],
    "h_close":[Vector3(.30,1.58,1.18),Vector3(-.562,1.54,.035),25.],
    "s_close":[Vector3(-.32,1.57,1.17),Vector3(.574,1.505,.042),25.],
    "high":[Vector3(-.39,2.64,2.51),Vector3(-.24,1.24,.06),48.],
    "reach":[Vector3(.14,1.72,1.43),Vector3(-.32,1.285,.07),52.],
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
    fov=lens[2]
    look_at(goal,Vector3.UP)
    rotate_object_local(Vector3.BACK,deg_to_rad(cut[4]*u))
    return cut[1]
