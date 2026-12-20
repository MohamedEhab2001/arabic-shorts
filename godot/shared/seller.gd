extends "res://hoba.gd"

func _init():
    var model=preload("res://models/Amm.glb").instantiate()
    model.name="Model"
    add_child(model)

func pose_face(mood,amount,blink,t):
    var v={"aa":0.,"O":0.,"E":0.,"PP":0.}
    for c in cues:
        if c.value=="X" or t<c.start-.04 or t>c.end+.04:continue
        var key={"A":"PP","B":"E","C":"aa","D":"aa","E":"O","F":"O","G":"PP","H":"E"}[c.value]
        v[key]+=smoothstep(c.start-.04,c.start+.04,t)-smoothstep(c.end-.04,c.end+.04,t)
    for k in v: weight(a,"viseme_"+k,v[k])
    for side in ["Left","Right"]:
        weight(a,"eyeBlink"+side,blink)
        weight(a,"eyeWide"+side,amount*.76 if mood=="Doubt" else 0.)
        weight(a,"mouthSmile"+side,amount*.84 if mood=="Smirk" else .08)
    weight(a,"browInnerUp",amount*.54 if mood=="Doubt" else .04)
    weight(a,"jawOpen",v.aa*.24+v.O*.12)
