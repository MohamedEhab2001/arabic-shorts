import assert from 'node:assert/strict'
import {safe,contacts} from '../sdk/performance/contact.mjs'
import {pose,audit,gait} from '../sdk/kinematics/integrity.mjs'
const model={span:42,hip:24,arm:96,fore:88,thigh:106,shin:115,floor:396,ankleHeight:35,pelvisY:142}
const hold={hands:{1:{at:[84,108,58],kind:'open'}}}
const ball={a:[0,70,0],b:[0,70,0],r:24}
const gaps=contacts(model,pose(model,hold),[ball])
assert.ok(gaps['body/0']<0)
assert.ok(safe(model,hold,hold))
assert.ok(!safe(model,hold,{}))
assert.ok(!safe(model,{}, {hands:{1:{at:[0,117,0]}}}))
assert.throws(()=>contacts(model,pose(model),[{...ball,r:-1}]))
assert.ok(contacts(model,pose(model),[],5)['1/fore/0']<contacts(model,pose(model))['1/fore/0'])
console.log('01 contact, support and clothing')
import {transfer} from '../sdk/performance/movement.mjs'
const cue={time:1,duration:3,kind:'lift',intensity:1}
const light=transfer(model,{}, {...cue,load:.1})
const heavy=transfer(model,{}, {...cue,load:.7})
assert.ok(heavy.drop>light.drop&&heavy.rig.spine<light.rig.spine)
assert.ok(safe(model,{},heavy))
assert.equal(transfer(model,hold,cue).drop,undefined)
assert.equal(transfer(model,hold,{...cue,locked:true}),hold)
assert.ok(transfer(model,{}, {...cue,time:.18,kind:'brake'}).drop>12)
console.log('02 shift before stance, lift and braking')
import {stride} from '../sdk/performance/movement.mjs'
for(const move of ['walk','run']){
  for(let i=0;i<80;i++){
    const a={time:i/40,move,yaw:90}
    const x=stride(model,a,{...cue,kind:move})
    assert.deepEqual(pose(model,x).gait,pose(model,a).gait)
    assert.ok(x.rig.pelvisYaw*x.rig.twist<=0)
    assert.ok(x.hands[1].fk.bend>0)
  }
}
assert.deepEqual(stride(model,hold,{...cue,kind:'turn'}).hands[1],hold.hands[1])
console.log('03 walk, run, pivot and counter-rotation')
import {accent,anticipate} from '../sdk/performance/movement.mjs'
assert.ok(accent(-.12)<0&&accent(.08)>.7&&accent(.3)<0)
assert.equal(Math.abs(accent(2)),0)
assert.ok(Math.abs(accent(-.0001)-accent(.0001))<.01)
assert.deepEqual(anticipate(model,hold,cue).hands,hold.hands)
console.log('04 anticipation, impulse, recovery')
import {arc,paths} from '../sdk/performance/movement.mjs'
const path=[[1,2,3],[4,5,6],[0,-8,0]]
assert.deepEqual(arc(...path,0),path[0])
assert.deepEqual(arc(...path,1),path[1])
assert.ok(arc(...path,.5)[1]<0)
let count=0
for(let i=0;i<48;i++){
  const a={time:i/48,move:'walk',yaw:78}
  const x=paths(model,a,cue)
  for(const l of pose(model,a).limbs){
    if(l.foot.plant)assert.equal(x.feet?.[l.side],undefined)
    else if(x.feet?.[l.side])count++
  }
}
assert.ok(count>12)
console.log('05 airborne arcs only, fixed stance and endpoints')
import {follow} from '../sdk/performance/movement.mjs'
const spring=t=>follow(model,{}, {...cue,kind:'brake',time:t}).follow
const impulse=spring(.1)
assert.ok(impulse.cloth>.18&&impulse.bag>.17&&impulse.hair!==impulse.hem)
assert.ok(Math.abs(spring(1.7).bag)<.02)
assert.deepEqual(impulse,spring(.1))
assert.ok(Math.abs(follow(model,{}, {...cue,impulse:100}).follow.cloth)<=.62)
console.log('06 damped scarf, bag, hair and hem')
import {direct} from '../sdk/performance/acting.mjs'
const focus=time=>direct({yaw:16},{target:[1,-.5],time,focusAt:.5})
assert.equal(focus(.46).look,16)
assert.ok(focus(.46).face.gaze>.9&&focus(.8).look>20)
assert.ok(focus(.8).face.pitch<0)
assert.equal(direct({yaw:0,look:41},{target:[1,0],time:1}).look,42)
console.log('07 eyes lead head with bounded neck motion')
import {body} from '../sdk/performance/acting.mjs'
const reactions=['fear','anger','surprise','sarcasm'].map(emotion=>body(model,{}, {...cue,kind:'react',emotion}))
assert.equal(new Set(reactions.map(v=>v.rig.spine)).size,4)
assert.ok(reactions[1].rig.spine>0&&reactions[0].rig.spine<0)
for(const a of reactions)assert.deepEqual(audit(model,pose(model,a)),[])
assert.deepEqual(body(model,hold,{...cue,emotion:'anger'}).hands[1],hold.hands[1])
console.log('08 four full body reactions, protected grip')
import {dialogue} from '../sdk/performance/acting.mjs'
const speech={face:{energy:.92,open:.8,round:.5,viseme:'tall'}}
const say=(time,kind='speak')=>dialogue(model,speech,{...cue,time,kind,beats:[.28]})
assert.equal(say(.28).face.open,.8)
assert.equal(say(.28).face.viseme,'tall')
assert.ok(say(.28).hands[1].fk.bend>say(.9).hands[1].fk.bend)
assert.ok(say(.51,'listen').rig.neck>say(.28,'listen').rig.neck)
console.log('09 dialogue and listener lag with preserved visemes')
import {perform,poseFrame,personality} from '../sdk/performance/index.mjs'
assert.throws(()=>personality('confident',{confidence:2}))
assert.throws(()=>personality('unknown'))
assert.deepEqual([7,8,9,10].map(i=>poseFrame(i,7,'twos')),[7,7,9,9])
assert.deepEqual([7,8,9,10].map(i=>poseFrame(i,7)),[7,8,9,10])
assert.throws(()=>poseFrame(5,7))
const immutable=JSON.stringify(hold)
for(const scale of [.75,1,1.25])for(const style of ['confident','neutral','nervous']){
  const m=Object.fromEntries(Object.entries(model).map(([k,v])=>[k,v*scale]))
  for(let i=0;i<40;i++){
    const a={move:i%2?'run':'walk',time:i/40,yaw:90}
    const result=perform(m,a,{style})
    assert.deepEqual(audit(m,pose(m,result)),[])
    assert.ok(safe(m,a,result))
    assert.deepEqual(result,perform(m,a,{style}))
  }
}
const react=style=>perform(model,{}, {...cue,kind:'react',emotion:'fear',style})
assert.ok(react('nervous').drop>react('confident').drop)
assert.ok(safe(model,hold,perform(model,hold,cue)))
assert.equal(JSON.stringify(hold),immutable)
console.log('10 style controls, morphology, deterministic ones/twos')
import {sampler} from '../tools/shot/export.mjs'
const player={actor:'a',x:200,y:390,scale:.51,action:'walk',advance:true,performance:{style:'nervous'}}
const clip={start:0,end:.3,players:[player]}
const shot={actors:{a:{...model,id:'a',height:1}},fps:10,duration:1,width:600,height:420,
  clips:[clip,{...clip,start:.3,end:1,cadence:'twos',camera:{zoom:[[0,1],[.7,2]]}}]}
const sample=sampler(shot)
assert.notDeepEqual(sample(0).players,sample(1).players)
assert.deepEqual(sample(3).players,sample(4).players)
assert.notDeepEqual(sample(3).camera,sample(4).camera)
assert.notDeepEqual(sample(4).players,sample(5).players)
assert.deepEqual(sample(4).players,sample(3).players)
const off=sampler({...shot,clips:[{...clip,end:1,players:[{...player,performance:undefined}]}]})
assert.equal(off(1).players[0].action.rig,undefined)
console.log('10 shot integration, odd cut, moving camera, opt-out')
const cast={a:{...model,id:'a',height:1},b:{...model,id:'b',height:1}}
const players=['a','b'].map((actor,i)=>({actor,x:300+i*270,y:450,scale:1,
  performance:{kind:i?'receive':'give',style:i?'nervous':'confident'},tracks:{yaw:i?-24:24}}))
const props=[{id:'handle',owner:'a',x:135,y:32,depth:66,grips:[
  {actor:'a',side:1,dy:13},{actor:'b',side:-1,dy:-13}]}]
const shared=sampler({...shot,actors:cast,objects:{handle:{radius:4}},
  clips:[{start:0,end:1,cadence:'twos',players,props}]})
for(let i=0;i<10;i++){
  const [a,b]=shared(i).players
  const [x,y,z]=a.items[0].world
  for(const [point,s] of [[a.points['L.contact'],1],[b.points['R.contact'],-1]]){
    assert.ok(Math.hypot(point[0]-x,point[1]-y-13*s,point[2]-z)<1e-6)
  }
}
const load={mass:.56,width:48,depth:54,inset:44,support:212,travel:49,
  height:131,layer:45,radius:4,shoulderGap:22}
const lift=sampler({...shot,actors:cast,duration:5,objects:{load},clips:[{start:0,end:5,
  players:[{actor:'a',x:300,y:450,scale:1,action:'lift',target:'load',performance:{emotion:'surprise'}}]}]})
for(let i=0;i<50;i++){
  const [a]=lift(i).players
  for(const side of ['L','R']){
    assert.ok(a.items[0].world[1]-load.height-a.points[side+'.arm.root'][1]>=load.shoulderGap-1e-6)
  }
}
console.log('10 shared grips, held prop timing and shoulder reserve')
