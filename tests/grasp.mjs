import assert from 'node:assert/strict'
import {sampler} from '../tools/shot/export.mjs'
import {contactError, distance, layers, pose} from '../sdk/kinematics/integrity.mjs'
import {contactLayers} from '../sdk/kinematics/dynamics.mjs'

const degrees = angle => Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))*180/Math.PI
const fps=24, duration=5
const model = k => ({
  id:'performer-'+k, span:49*k, arm:98*k, fore:96*k, hip:24*k,
  thigh:115*k, shin:114*k, floor:182+228*k, height:1, hand:{scale:1.1*k}
})
function take(m,player,object,props=[]) {
  return sampler({fps,duration,width:800,height:540,actors:{lead:m},objects:{prop:object},
    clips:[{start:0,end:duration,players:[{actor:'lead',x:400,y:500,scale:1,...player}],props}]})
}
function check(m,sample,side,support,maxBend) {
  let previous,bindings=0
  for(let i=0;i<fps*duration;i++){
    const [player]=sample(i).players
    const p=pose(m,player.action)
    const {arm,hand,graspAt}=p.limbs.find(l=>l.side===side)
    const target=player.action.hands[side]
    const prefix=m.id+' side '+side+' frame '+i
    assert.equal(hand.support,support,prefix)
    assert.equal(hand.reach,target.reach,prefix)
    assert.equal(Boolean(graspAt),target.reach===1,prefix)
    const fore=Math.atan2(arm.tip[0]-arm.joint[0],arm.joint[1]-arm.tip[1])
    assert.ok(degrees(hand.angle-fore)<maxBend,prefix+' wrist deflection')
    if(graspAt){
      const report=contactError(p,side,graspAt)
      assert.ok(report.passed&&report.contactCount===5&&report.residual<1e-6,prefix+' grip')
      bindings++
    }
    if(previous){
      // A change of binding state must not introduce an angle or finger pop.
      assert.ok(degrees(hand.angle-previous.hand.angle)<15,prefix+' wrist jump')
      assert.ok(distance(arm.joint,previous.arm.joint)<.35*m.fore,prefix+' elbow jump')
      for(const [j,digit] of hand.joints.entries()){
        const before=previous.hand.joints[j].points.at(-1)
        assert.ok(distance(before,digit.points.at(-1))<3.5,prefix+' '+digit.name+' jump')
      }
    }
    previous={arm,hand}
  }
  assert.ok(bindings>0&&bindings<fps*duration)
}

// Both hands share a broad load. The contact line follows arm length and lift
// height. Explicit handle bindings still retain their shaft orientation.
for(const [k,grip] of [[.8,undefined],[1,'support'],[1.2,'pair']]){
  const m=model(k)
  const lift={action:'lift',target:'prop'}
  const object={mass:.48,width:48*k,depth:56*k,inset:42*k,support:232*k,
    travel:45*k,height:128*k,shoulderGap:25*k,layer:48,radius:4,grip}
  const load=take(m,lift,object)
  for(const side of [-1,1])check(m,load,side,true,42)
  const handles=take(m,lift,{...object,grip:'handle'})
  for(const hand of Object.values(handles(48).players[0].action.hands)){
    assert.equal(hand.support,false)
    assert.equal(Math.abs(hand.angle),Math.PI/2)
  }

  // Tilt and raise a narrow object, turn the body, then put it down.
  for(const side of [-1,1]){
    const tracks={yaw:[[0,side*23],[2,side*23],[3,-side*23]]}
    const prop={id:'prop',owner:'lead',depth:60*k,
      x:[[0,46*k*side],[1,46*k*side],[2,130*k*side],[3,130*k*side],[4,90*k*side]],
      y:[[0,148*k],[1,148*k],[2,-66*k],[3,-66*k],[4,110*k]],
      tilt:[[0,0],[2,-.08*side],[4,-.19*side]],
      grips:[{actor:'lead',side,reach:[[0,0],[1,1],[4,1],[5,0]]}]}
    const sample=take(m,{tracks},{radius:4},[prop])
    const entered=sample(25)
    check(m,sample,side,false,76)
    assert.deepEqual(sample(25),entered)
  }
}

// Mirror both roles and vary rig size. The first performer receives the prop,
// then raises it after the second hand opens and withdraws.
for (const direction of [-1,1]) for (const k of [.8,1.2]) {
  const receiver=model(k), giver={...model(k),span:54*k}
  const actors={receiver,giver}
  const players=Object.keys(actors).map((actor,i)=>({
    actor,x:400+i*direction*286*k,y:500,scale:1,
    tracks:{yaw:[[0,direction*(i?-16:23)],[1,direction*(i?-23:14)],[4,direction*(i?-20:22)]]}
  }))
  const prop={id:'prop',owner:'receiver',depth:66*k,
    x:[[0,155*direction*k],[1.6,143*direction*k],[3,143*direction*k],[4,115*direction*k]],
    y:[[0,70*k],[1.6,32*k],[3,32*k],[4,-42*k]],
    grips:[
      {actor:'receiver',side:direction,dy:13*k,reach:[[0,0],[1.2,0],[2,1]]},
      {actor:'giver',side:-direction,dy:-13*k,reach:[[0,1],[2.6,1],[3.5,0]]}
    ]}
  const sample=sampler({fps,duration,width:800,height:540,actors,objects:{prop:{radius:4}},
    clips:[{start:0,end:duration,players,props:[prop]}]})
  const frames=Array.from({length:fps*duration},(_,i)=>sample(i))
  for (const [index,m] of [receiver,giver].entries()) {
    const side=index?-direction:direction
    check(m,i=>({players:[frames[i].players[index]]}),side,false,76)
    for (const [i,{players}] of frames.entries()) {
      const player=players[index], p=pose(m,player.action)
      const {arm,graspAt,hand}=p.limbs.find(l=>l.side===side)
      const prefix=m.id+' side '+side+' frame '+i
      assert.equal(!!graspAt,index?i<=2.6*fps:i>=2*fps,prefix+' binding')
      const nodes=contactLayers(layers(p),player.action.contactPlanes)
      assert.ok(nodes.find(n=>n.slot==='sleeve' && n.side===side).z>0,prefix+' occluded sleeve')
      if (index && hand.reach>.5 && hand.reach<.8) {
        const separation=direction*(player.x+arm.tip[0]-players[0].items[0].world[0])
        assert.ok(separation>.36*m.fore,prefix+' withdrawal crossing second hand')
      }
      if (!graspAt || arm.tip[1]<arm.root[1]+.14*m.arm) continue
      const retreat=side*(arm.root[0]-arm.joint[0])/m.arm
      const forward=side*(arm.tip[0]-arm.joint[0])/m.fore
      const angle=v=>Math.atan2(v[1]-arm.joint[1],v[0]-arm.joint[0])
      assert.ok(retreat<.08,prefix+' elbow behind shoulder')
      assert.ok(forward>.52,prefix+' forearm foreshortened')
      assert.ok(degrees(angle(arm.root)-angle(arm.tip))>40,prefix+' projected elbow too closed')
    }
  }
  assert.deepEqual(sample(20),frames[20])
}
