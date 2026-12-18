import assert from 'node:assert/strict'
import {fall} from '../sdk/kinematics/fall.mjs'
import {pose,audit} from '../sdk/kinematics/integrity.mjs'

const eps=1e-6
const close=(a,b)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const generic={arm:95,fore:94,span:50,hip:25,thigh:110,shin:110,
  pelvisY:145,floor:400,ankleHeight:36}
for(const t of [NaN,Infinity])assert.throws(()=>fall(generic,t))
for(const bad of [{direction:0},{toe:0},{palmRadius:-2},{kneeRadius:39}]){
  assert.throws(()=>fall(generic,.1,bad))
}
assert.deepEqual(fall(generic,2),fall(generic,1))
assert.deepEqual(fall(generic,-.25),fall(generic,0))
let samples=0
for(const rig of [generic,{...generic,thigh:105,shin:100,arm:106,fore:94,span:65,pelvisY:140},
                 {...generic,thigh:133,shin:130,arm:101,fore:105,pelvisY:166}]){
  for(const scale of [.55,1,1.7]){
    const m=Object.fromEntries(Object.entries(rig).map(([k,v])=>[k,v*scale]))
    m.hand={scale}
    for(const direction of [-1,1]){
      const fixed=new Map(),heights=[],angles=[]
      for(let i=0;i<=200;i++){
        const q=fall(m,i/200,{direction})
        const p=pose(m,q.action),a=q.angle,s=Math.sin(a),c=Math.cos(a)
        const world=([x,y])=>[q.hip[0]+c*direction*x-s*(y-m.pelvisY),
          q.hip[1]+s*direction*x+c*(y-m.pelvisY)]
        assert.deepEqual(audit(m,p),[])
        assert.equal(q.origin[1],m.floor-m.pelvisY)
        assert.ok(q.plants.length>0)
        heights.push(world(p.limbs[0].arm.root)[1])
        angles.push(a*direction)
        const locations=new Map()
        for(const {arm,leg,side} of p.limbs){
          close(leg.error,0)
          close(arm.error,0)
          const [x,y]=world(leg.tip),toe=q.radii.toe*direction,A=m.ankleHeight
          const [kx,ky]=world(leg.joint),[px,py]=world(arm.tip)
          const shoe=a+direction*q.action.ankleRotation[side],cs=Math.cos(shoe),sn=Math.sin(shoe)
          locations.set('toe'+side,[x+toe*cs-A*sn,y+toe*sn+A*cs])
          locations.set('knee'+side,[kx,ky+q.radii.knee])
          locations.set('palm'+side,[px,py+q.radii.palm])
          assert.ok(world(arm.joint)[1]<0)
        }
        // Check the solved links independently, including limbs in flight.
        for(const [name,[,y]] of locations)assert.ok(y<eps,name+' pierced floor by '+y)
        for(const plant of q.plants){
          const name=plant.part+plant.side,[x,y]=locations.get(name)
          const key=name==='toe1'&&i<100?'rearStart':name
          if(!fixed.has(key))fixed.set(key,x)
          close(x,plant.world[0])
          close(x,fixed.get(key))
          close(y,0)
          if(plant.part==='palm'){
            const hand=q.action.hands[plant.side]
            assert.ok(hand.planted)
            close(hand.angle+a*direction,Math.PI/2)
          }
        }
        samples++
      }
      assert.deepEqual([...fixed.keys()],['toe-1','rearStart','knee-1','palm-1','knee1','palm1','toe1'])
      assert.ok(angles[96]-angles[80]>angles[40]-angles[24])
      // After bracing the shoulder descends, recoils and settles.
      assert.ok(heights[131]>heights[113]+20*scale)
      assert.ok(heights[131]>heights[160]+4*scale)
      assert.ok(Math.abs(heights[200]-heights[197])<2*scale)
    }
  }
}
console.log('Fall contacts and recovery passed for '+samples+' poses')
