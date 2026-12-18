import assert from 'node:assert/strict'
import {pose, distance} from '../sdk/kinematics/integrity.mjs'
import {stairs} from '../sdk/kinematics/travel.mjs'

// Zero degrees means a straight knee. Measure the solved bones so a clamped
// target or a change in camera angle cannot conceal a collapsed stance.
function flexion(m,leg){
  const reach=distance(leg.root,leg.tip)
  const cosine=(reach**2-m.thigh**2-m.shin**2)/(2*m.thigh*m.shin)
  return Math.acos(Math.min(1,Math.max(-1,cosine)))*180/Math.PI
}

const resolution=128,eps=1e-6

// A moving ankle can clear the stairs while the trailing heel clips a riser.
// Check the projected sole at both ends and just above each crossed edge.
function checkSole(ankle,pitch,m,{count,run,rise},direction,label){
  const c=Math.cos(pitch),s=Math.sin(pitch)
  const point=dx=>[ankle[0]+direction*(dx*c-m.ankleHeight*s),
    ankle[1]+dx*s+m.ankleHeight*c,ankle[2]]
  const heel=point(-m.heel),toe=point(m.toe)
  const floor=x=>(Math.min(count,Math.max(0,Math.round(x/run)))-count)*rise
  const from=direction*heel[0],to=direction*toe[0]
  assert.ok(from<to,label+' inverted shoe')
  assert.ok(heel[1]<=floor(from)+eps,label+' heel pierced a tread')
  assert.ok(toe[1]<=floor(to)+eps,label+' toe pierced a tread')
  for(let i=0;i<count;i++){
    const edge=(i+.5)*run
    if(from<edge&&edge<to){
      const y=heel[1]+(toe[1]-heel[1])*(edge-from)/(to-from)
      assert.ok(y<=(i-count)*rise+eps,label+' sole crossed a riser')
    }
  }
  return [heel,toe]
}

let samples=0
function descend(m,options){
  const {period,count,rise,run,yaw=90}=options
  const length=m.thigh+m.shin, direction=Math.sign(yaw)
  const anchors=new Map(),sequence=[]
  const at=phase=>stairs(m,phase*period,{...options,down:true})
  const initial=at(0)
  let last,peakSwing=0,peakStance=0,stanceSum=0,peakEnd=0
  const recovery=Array(count+1).fill(Infinity)
  for(let i=0;i<=(count+1)*resolution;i++){
    const phase=i/resolution,step=Math.min(count,Math.floor(phase))
    const support=step%2?-1:1
    const {action,root,plants}=at(phase)
    const p=pose(m,action)
    const label='leg length '+length+' yaw '+yaw+' phase '+phase
    const frame=[]
    assert.equal(p.dir.yaw,yaw)
    const contact=plants.find(plant=>plant.s===support)
    assert.ok(contact,label+' missing stance')
    for(const {leg,side} of p.limbs){
      assert.ok(leg.error<eps,label+' unreachable foot')
      assert.ok(Math.abs(distance(leg.root,leg.joint)-m.thigh)<eps)
      assert.ok(Math.abs(distance(leg.joint,leg.tip)-m.shin)<eps)
      const world=point=>[root[0]+point[0],root[1]+p.offset+point[1]-m.floor,root[2]+point[2]]
      const [hip,knee,ankle]=[leg.root,leg.joint,leg.tip].map(world)
      const pitch=direction*(action.ankleRotation?.[side]??0)
      frame.push(hip,knee,ankle,...checkSole(ankle,pitch,m,options,direction,label))
      const angle=flexion(m,leg)
      const sole=ankle[1]+m.ankleHeight
      const tread=(step-count)*rise
      // Positive Y points down. The projected knee should stay in front
      // of the hip-to-ankle chord, including when the descent is mirrored.
      const bend=(knee[0]-hip[0])*(ankle[1]-hip[1])-(knee[1]-hip[1])*(ankle[0]-hip[0])
      assert.ok(direction*bend>=-eps,label+' reversed knee')
      if(i===0||i===(count+1)*resolution){
        assert.ok(Math.abs(pitch)<eps,label+' tilted landing')
        assert.ok(Math.abs(sole-tread)<eps,label+' landing height')
        peakEnd=Math.max(peakEnd,angle)
      }
      if(side===support){
        // Compare successive actual contacts to the first one on this tread,
        // independently of the animation's reported target.
        if(!anchors.has(step))anchors.set(step,ankle)
        assert.ok(distance(ankle,anchors.get(step))<eps,label+' foot slide')
        assert.ok(distance([ankle[0],ankle[1]+m.floor,ankle[2]],contact.world)<eps,label+' plant target')
        assert.ok(Math.abs(pitch)<eps,label+' tilted support foot')
        assert.ok(Math.abs(sole-tread)<eps,label+' planted sole')
        assert.ok(Math.abs(direction*ankle[0]-step*run)<run/2,label+' wrong tread')
        peakStance=Math.max(peakStance,angle)
        stanceSum+=angle
        recovery[step]=Math.min(recovery[step],angle)
      }else peakSwing=Math.max(peakSwing,angle)
    }
    if(last)frame.forEach((point,j)=>{
      assert.ok(distance(last[j],point)<5*length/resolution,label+' discontinuous leg motion')
    })
    last=frame
    sequence.push(frame)
    samples++
  }
  const mean=stanceSum/sequence.length
  assert.ok(mean<55,'sustained crouch, mean stance flexion '+mean)
  assert.ok(peakStance<78,'deep stance '+peakStance)
  assert.ok(peakSwing<110,'excessive swing flexion '+peakSwing)
  assert.ok(peakEnd<35,'bent knees on a level landing '+peakEnd)
  assert.ok(recovery.every(angle=>angle<40),'no knee extension between steps '+recovery)
  assert.deepEqual(at(0),initial)
  return sequence
}

for(const [thigh,shin,runRatio,riseRatio,count,period,hipRatio,heelRatio,toeRatio] of [
  [115,114,.424,.135,4,.61,.105,.11,.28],
  [79,87,.39,.12,3,.75,.12,.085,.20],
  [152,135,.43,.14,5,.53,.095,.095,.25],
  // At an oblique angle the wider stance brings one heel closer to the riser.
  [94,106,.40,.14,3,.67,.18,.108,.28]
]){
  const length=thigh+shin,pelvisY=.64*length,ankleHeight=.16*length
  const m={thigh,shin,pelvisY,ankleHeight,floor:pelvisY+ankleHeight+.995*length,
    heel:heelRatio*length,toe:toeRatio*length,
    arm:.43*length,fore:.42*length,span:.21*length,hip:hipRatio*length}
  const options={count,period,run:runRatio*length,rise:riseRatio*length}
  const right=descend(m,options),left=descend(m,{...options,yaw:-90})
  right.forEach((frame,i)=>frame.forEach(([x,y],j)=>{
    const [u,v]=left[i][j]
    assert.ok(Math.hypot(x+u,y-v)<eps,'mirrored profile changed the stride')
  }))
  descend(m,{...options,yaw:79})
}
console.log('Stair descent passed for '+samples+' poses')
