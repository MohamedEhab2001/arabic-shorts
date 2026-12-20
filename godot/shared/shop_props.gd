extends "res://clock_shop.gd"

const SWITCH=Vector3(-.043,1.02,.189)
const PLATE=Vector3(-.061,1.055,.414)
var cap
var bread
var bite=[]
var frames
var tool
var crumbs=[]
var bulb
var overhead=OmniLight3D.new()
var repair=Vector3(.12,1.06,-.08)

func _ready():
    super._ready()
    ledger.visible=false
    phone.visible=false
    for item in get_children():
        if item is MeshInstance3D and item.position.is_equal_approx(Vector3(-.098,1.002,.125)):item.hide()
    var base=group(self,SWITCH)
    box(base,Vector3.ZERO,Vector3(.26,.061,.22),"182632")
    box(base,Vector3(0,.034,0),Vector3(.25,.012,.21),BRASS)
    for i in [-1,1]:
        for j in [-1,1]:disk(base,Vector3(i*.103,.044,j*.083),.008,.01,DARK).rotation.x=0
    disk(base,Vector3(0,.049,0),.088,.021,DARK).rotation.x=0
    cap=group(base,Vector3(0,.071,0))
    disk(cap,Vector3.ZERO,.072,.044,"ad1024",.28).rotation.x=0
    disk(cap,Vector3(0,.023,0),.067,.009,"fb2327",.86).rotation.x=0
    disk(cap,Vector3(-.032,.029,0),.013,.002,"ff9281",.94).rotation.x=0
    var dish=disk(self,PLATE-Vector3.UP*.057,.134,.012,"fce4ad")
    dish.rotation.x=0
    bread=group(self,PLATE)
    for i in 8:
        var piece_root=group(bread,Vector3((i-3.5)*.023,0,0))
        if i>5:bite.append(piece_root)
        var width=.104-.0029*pow(i-3.5,2)
        for layer in [[-.028,.026,"c96c28"],[-.009,.014,"703327"],[.002,.011,"81b544"],[.012,.009,"ffba30"],[.03,.028,"f8b04b"]]:
            box(piece_root,Vector3(0,layer[0],0),Vector3(.0233,layer[1],width),layer[2])
        for j in [-1,1]:
            box(piece_root,Vector3(0,.045,j*.018),Vector3(.008,.003,.004),"fff6c5").rotation.y=i
    for i in 9:crumbs.append(box(self,Vector3.ZERO,Vector3(.007,.006,.007),"ffb344"))
    frames=group(self,Vector3.ZERO)
    for side in [-1,1]:
        var lens=group(frames,Vector3(side*.053,0,0))
        for j in 24:
            var a=TAU*j/24.
            box(lens,Vector3(.045*cos(a),.045*sin(a),0),Vector3(.007,.013,.009),"231e32").rotation.z=a
        box(lens,Vector3(side*.043,0,-.063),Vector3(.007,.008,.131),"312133")
        box(lens,Vector3(side*.044,0,-.004),Vector3(.012,.012,.014),BRASS)
    box(frames,Vector3(0,.012,0),Vector3(.026,.007,.008),DARK)
    tool=group(self,Vector3.ZERO)
    disk(tool,Vector3.ZERO,.017,.133,"cc3921").rotation.x=0
    disk(tool,Vector3(0,-.109,0),.005,.091,"becedf").rotation.x=0
    for i in [-1,1]:disk(tool,Vector3(0,i*.055,0),.018,.012,BRASS).rotation.x=0
    disk(self,repair-Vector3.UP*.061,.06,.017,BRASS).rotation.x=0
    disk(self,repair-Vector3.UP*.049,.046,.011,DARK).rotation.x=0
    var lamp=group(self,Vector3(.005,2.10,-.42))
    box(lamp,Vector3(0,.58,0),Vector3(.012,1.1,.012),DARK)
    disk(lamp,Vector3.ZERO,.126,.069,BRASS).rotation.x=0
    bulb=disk(lamp,Vector3(0,-.05,0),.086,.045,"fff4ad",2.8)
    bulb.rotation.x=0
    lamp.add_child(overhead)
    overhead.position.y=-.137
    overhead.light_color=Color("ffe6b2")
    overhead.omni_range=2.35

func switch_state(t,press,dim):
    cap.position.y=.071-.023*press
    bulb.visible=dim<.5
    overhead.light_energy=(1.-dim)*.68
    animate(t,610.+t/60.,.05+.12*dim,false,"",0)
    for i in hands.size():hands[i][1].rotation.z-=t*(.21+.01*i)
