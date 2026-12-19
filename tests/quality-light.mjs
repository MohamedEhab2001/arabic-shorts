import assert from 'node:assert/strict'
import {pose} from '../sdk/kinematics/integrity.mjs'
import {projectPose} from '../sdk/lighting/posed.mjs'
const base={span:43,hip:23,arm:92,fore:92,thigh:104,shin:106,pelvisY:139,floor:383,ankleHeight:36,gear:[]}
const a={shift:4,yaw:32,rig:{roll:7},follow:{bag:.25}}
const mirror={a:-2,b:0,c:0,d:2,e:550,f:12}
const spin={a:0,b:2,c:-2,d:0,e:550,f:12}
const prop={item:{world:[90,200,14],tilt:Math.PI/2},dimensions:{width:10,height:50}}
const render=(M,items=[],m=base)=>projectPose(m,pose(m,a),a,150,205,.6,M,items)
const rear=render(mirror,[prop]),turned=render(spin,[prop])
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,[x,y])
function check(view,x,y,r,h){
  const item=view.forms.find(s=>s.a[2]===28&&Math.abs(s.a[0]-x)<.0001)
  assert.ok(item)
  near(item.a[1],y);near(item.r,r);near(item.h,h)
}
check(rear,340,412,30,12)
check(turned,150,222,12,30)
near(turned.floor,312)
assert.ok(rear.forms.length>=42)
const m={...base,gear:[{id:'pack',motion:'bag',anchor:'hip',side:-1}]}
assert.equal(render(mirror,[],m).forms.length,render(mirror).forms.length+1)
for(const entry of [rear,turned,render(spin,[],m)]){
  assert.ok(entry.forms.every(q=>[...q.a,...q.b,q.r,q.h??q.r].every(Number.isFinite)&&q.r>0))
}
assert.throws(()=>render({...mirror,a:0}))
assert.throws(()=>render(spin,[{...prop,item:{world:[3,NaN,1]}}]))
console.log('Live poses, digit capsules, rotating props, mirrored depth and moving gear passed')
