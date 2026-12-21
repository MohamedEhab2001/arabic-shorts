extends "res://art.gd"

const TEAL="167c83"
const CORAL="d95d42"
const SKY="4596bd"
const SAND="ffcc83"
var street
var shore
var party
var tram
var bike
var boat
var draw
var pulley
var drops=[]
var ribbon
var winds=[]
var crowd=[]
var sails=[]

func house(g,x,z,w,h,c):
    var wall=group(g,Vector3(x,0,z))
    box(wall,Vector3(0,h/2,0),Vector3(w,h,3),c)
    box(wall,Vector3(0,h,0),Vector3(w+.16,.16,3.28),IVORY)
    box(wall,Vector3(0,h+.29,0),Vector3(w-.26,.48,2.83),c)
    for j in range(int(h/2.48)):
        for i in [-1,1]:
            var y=1.22+j*2.42
            var px=i*w*.24
            box(wall,Vector3(px,y,1.51),Vector3(1.01,1.54,.08),IVORY)
            box(wall,Vector3(px,y,1.58),Vector3(.83,1.39,.08),DARK if j!=2 else SAND)
            box(wall,Vector3(px,y,1.64),Vector3(.036,1.35,.04),c)
            if j==0:continue
            box(wall,Vector3(px,y-.71,1.75),Vector3(1.56,.144,.69),IVORY)
            for k in range(-2,3):
                box(wall,Vector3(px+.31*k,y-.39,2.045),Vector3(.042,.53,.052),TEAL)
            box(wall,Vector3(px,y-.124,2.045),Vector3(1.46,.076,.05),TEAL)
    for k in range(9):
        box(wall,Vector3((k-4)*w/9,2.29,1.91),Vector3(w/9,.12,1.18),IVORY if k%2 else CORAL).rotation.x=.27

func palms(g,x,z,h):
    var p=group(g,Vector3(x,0,z))
    cyl(p,Vector3(0,h/2,0),.22,h,WOOD)
    for i in 8:
        var leaf=group(p,Vector3(0,h,0))
        leaf.rotation.y=i*.7854
        ball(leaf,Vector3(.69,.1,0),Vector3(1.94,.296,.63),"388674" if i%2 else "72ac51").rotation.z=-.2+.37*sin(i*3.7)
    for j in [-1,1]:ball(p,Vector3(j*.135,h-.13,0),Vector3(.25,.32,.27),WOOD)

func lights(g,z,y):
    for k in range(-13,14):
        var height=y+.007*k*k
        var p=Vector3(.49*k,height,z)
        rod(g,p,p+Vector3(.49,.007*(2*k+1),0),.019,INK)
        if k%2==0:ball(g,p-Vector3.UP*.09,Vector3(.122,.169,.12),"ffca53",2.8)
        else:
            var ribbon_piece=box(g,p-Vector3.UP*.14,Vector3(.276,.31,.018),[TEAL,GOLD,CORAL][abs(k)%3])
            winds.append(ribbon_piece)

func setup_town():
    street=group(self)
    shore=group(self,Vector3(0,0,24))
    party=group(self,Vector3(27,0,0))
    box(street,Vector3(0,-.122,0),Vector3(50,.23,13),"d4966a")
    box(street,Vector3(0,.002,2.52),Vector3(50,.012,2.75),"627292")
    for i in [-1,1]:box(street,Vector3(0,.01,2.52+.57*i),Vector3(50,.016,.065),DARK)
    for i in range(-4,5):
        house(street,i*4.52,-4.42,4.52,5.1+2.46*(abs(i+3)%3),[CORAL,"eaa264",TEAL,"f3b98f"][posmod(i,4)])
        if i%2:palms(street,i*4.52-1.85,-1.86,3.69)
    lights(street,-1.01,3.33)
    var bakery=group(street,Vector3(4.3,0,-1.69))
    label(bakery,Vector3(0,2.91,.04),"عيش بلدي",.41,IVORY)
    box(bakery,Vector3(0,2.89,0),Vector3(2.61,.65,.07),TEAL)
    box(bakery,Vector3(0,.49,0),Vector3(2.45,.96,.63),WOOD)
    for k in 16:
        ball(bakery,Vector3((k%8-3.5)*.284,1.+.067*(k/8),.11*sin(k)),Vector3(.362,.123,.361),SAND)
    tram=group(street)
    box(tram,Vector3(0,.562,0),Vector3(5.31,.878,1.46),GOLD)
    box(tram,Vector3(0,1.66,-.687),Vector3(5.31,1.51,.075),TEAL)
    box(tram,Vector3(0,2.46,0),Vector3(5.52,.24,1.61),"1f4154")
    box(tram,Vector3(0,.886,0),Vector3(5.36,.155,1.48),IVORY)
    for i in range(-3,4):
        box(tram,Vector3(i*.855,1.71,.67),Vector3(.074,1.52,.08),GOLD)
    for x in [-1.77,1.77]:wheel(tram,Vector3(x,.338,.739),.656)
    label(tram,Vector3(0,.53,.747),"محطة الرمل   ٧",.225,DARK)
    bike=group(street)
    for i in [-1,1]:
        var wh=wheel(bike,Vector3(i*.75,.334,0),.659)
        sails.append(wh)
        rod(bike,Vector3(i*.75,.334,0),Vector3(.2,.77,0),.069,CORAL)
        rod(bike,Vector3(i*.75,.334,0),Vector3(-.52,.766,0),.063,TEAL)
    box(bike,Vector3(-.23,.729,0),Vector3(1.31,.09,.36),WOOD)
    rod(bike,Vector3(.75,.34,0),Vector3(.66,1.238,0),.053,DARK)
    box(bike,Vector3(.643,1.2,0),Vector3(.071,.062,.62),INK)
    waterfront()
    wedding()

func waterfront():
    box(shore,Vector3(0,-.28,0),Vector3(90,.39,80),"146c92")
    for i in range(-8,9):
        var height=3.0+abs(sin(i*5.16))*5.
        box(shore,Vector3(i*3.41,height*.5,-21.),Vector3(3.43,height,2.1),"a97676" if i%2 else "cb8a71")
        for row in range(int(height/1.4)):
            for j in [-1,1]:box(shore,Vector3(i*3.41+.72*j,row*1.4+.9,-19.91),Vector3(.72,.81,.09),"855a67")
    for i in 102:
        drops.append(box(shore,Vector3(1.99*sin(i*6.4),-.074,-9+fmod(i*.627,20)),Vector3(.15+.032*(i%8),.018,.053),"45c7cc",.24))
    for sign_x in [-1,1]:
        box(shore,Vector3(9.51*sign_x,-.31,0),Vector3(12.44,1.20,40),"edab7e")
        box(shore,Vector3(3.24*sign_x,.14,0),Vector3(.21,.33,40),IVORY)
        for k in range(-3,4):
            var block=group(shore,Vector3(sign_x*8.,.29,k*4.))
            block.rotation.y=-sign_x*PI/2
            house(block,0,0,4.,5.1+2.45*(k%2+1),[TEAL,SAND,CORAL][abs(k)%3])
            palms(shore,sign_x*5.56,k*4.+1.,3.13)
    for i in range(15):
        var y=.29+(i+1)*.12
        box(shore,Vector3(-4.19,y/2,-2.79+i*.35),Vector3(1.66,y,.355),SAND)
        box(shore,Vector3(-4.19,y, -2.926+i*.35),Vector3(1.66,.022,.059),IVORY)
    box(shore,Vector3(-4.18,1.043,3.38),Vector3(2.19,2.09,2.305),WOOD)
    box(shore,Vector3(-4.18,2.08,3.38),Vector3(2.21,.042,2.32),TEAL)
    for i in [-1,1]:
        box(shore,Vector3(3.238*i,1.,3.67),Vector3(.42,2.,1.52),DARK)
        box(shore,Vector3(3.238*i,2.,3.67),Vector3(.53,.17,1.56),GOLD)
    draw=group(shore,Vector3(-3.18,2.,3.67))
    box(draw,Vector3(3.18,0,0),Vector3(6.36,.28,1.55),DARK)
    for i in [-1,1]:
        box(draw,Vector3(3.18,.56,.74*i),Vector3(6.36,.073,.072),GOLD)
        for k in range(12):
            box(draw,Vector3(.28+k*.525,.34,i*.74),Vector3(.058,.49,.052),CORAL)
    pulley=group(shore,Vector3(-3.071,3.12,3.52))
    cyl(shore,Vector3(-3.071,2.54,3.39),.17,1.13,DARK)
    for j in 12:
        var a=j*PI/6.
        box(pulley,Vector3(.36*cos(a),.36*sin(a),0),Vector3(.066,.204,.077),CORAL).rotation.z=a
        if j%3==0:rod(pulley,Vector3.ZERO,Vector3(.37*cos(a),.37*sin(a),0),.053,GOLD)
    cyl(pulley,Vector3.ZERO,.114,.169,INK).rotation.x=PI/2
    boat=group(shore)
    box(boat,Vector3(0,.20,0),Vector3(2.44,.58,3.45),CORAL)
    box(boat,Vector3(0,.471,0),Vector3(2.49,.131,3.53),IVORY)
    box(boat,Vector3(0,.27,1.78),Vector3(1.85,.489,.38),TEAL)
    for i in [-1,1]:
        for j in [-1,1]:
            cyl(boat,Vector3(i*1.12,1.56,j*1.56),.064,2.14,TEAL)
        box(boat,Vector3(i*1.19,.787,0),Vector3(.118,.56,3.39),TEAL)
        for k in range(-2,3):
            cyl(boat,Vector3(i*.48*k,2.57,1.66),.177,.214,GOLD if k%2 else CORAL,.51)
    box(boat,Vector3(0,2.765,0),Vector3(2.61,.14,3.68),TEAL)
    label(boat,Vector3(0,.344,1.981),"مريم",.244,IVORY)
    ribbon=group(shore,Vector3(-3.28,.52,-5.72))
    cyl(shore,Vector3(-3.46,.48,-5.72),.18,.51,DARK)
    box(ribbon,Vector3(.299,0,0),Vector3(.602,.064,.063),GOLD)
    box(ribbon,Vector3(.603,0,0),Vector3(.054,.146,.054),CORAL)

func wedding():
    box(party,Vector3(0,-.15,0),Vector3(20,.3,14),WOOD)
    for i in range(-4,5):
        for j in range(-3,4):
            box(party,Vector3(i*.86,.004,j*.86),Vector3(.846,.017,.846),"ad5251" if (i+j)%2 else "dc8857")
    for i in [-1,1]:
        cyl(party,Vector3(i*1.66,1.49,-1.71),.174,2.98,GOLD)
        box(party,Vector3(i*2.58,1.79,-1.82),Vector3(1.62,3.71,.219),"943048")
        for j in 16:
            ball(party,Vector3(i*(1.67+.123*sin(j)),.42+j*.192,-1.61),Vector3(.26,.26,.23),IVORY if j%2 else CORAL)
    for i in range(-10,11):
        ball(party,Vector3(i*.17,3.55-.0048*i*i,-1.65),Vector3(.256,.29,.215),IVORY if i%2 else GOLD,.35)
    box(party,Vector3(0,1.91,-2.04),Vector3(9,4,.102),"392852")
    label(party,Vector3(0,2.67,-1.83),"ليلة مريم",.389,"ffdb6c")
    lights(party,-.71,3.5)
    lights(party,1.6,3.83)
