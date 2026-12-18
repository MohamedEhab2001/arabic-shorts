import assert from 'node:assert/strict'
import {skeleton} from '../sdk/pose.mjs'
import {motionSampler,compileMotion} from '../sdk/kinematics/index.mjs'
import {layers,plus,distance} from '../sdk/kinematics/integrity.mjs'
import {contactLayers} from '../sdk/kinematics/dynamics.mjs'
import {talk} from '../sdk/kinematics/speech.mjs'
const skin={sizes:{upper:90,lower:80,thigh:110,shin:110,shoulders:50,head:100}}
assert.deepEqual(motionSampler({mode:'mixed-scene',skin,action:{}})(1),skeleton(skin,{},1))
const rig=k=>({id:'test-'+k,revision:1,palette:{line:'#222222'},gear:[],height:1,
  hip:24*k,span:49*k,thigh:115*k,shin:114*k,arm:98*k,fore:96*k,floor:182+228*k})
for(const factor of [.6,.84,1,1.18,1.5]){
  const model=rig(factor)
  for(const down of [false,true]){
    const at=motionSampler({mode:'kinematics',version:1,model,cue:{actor:model.id,action:'climb',options:{down}}})
    let prev
    for(let i=0;i<120;i++){
      const {joints,root,plants}=at(i*1.008/24)
      if(prev)assert.ok(root[0]>=prev[0]&&(root[1]-prev[1])*(down?1:-1)>=0)
      prev=root
      for(const {world,s} of plants){
        const foot=joints.limbs.find(l=>l.side===s).leg.tip
        assert.ok(distance(world,plus(foot,[root[0],root[1]+joints.offset,0]))<1e-6)
      }
    }
    assert.equal(JSON.stringify(at(.25)),JSON.stringify(at(.25)))
  }
}
const model=rig(1),cue={actor:model.id,action:'lift',target:'crate'}
const objects={crate:{height:154,mass:.68,width:57,depth:58,inset:32,support:238,travel:36,layer:48,radius:4}}
const spec={version:1,cue,objects,model}
for(const field of ['actor','target','action'])assert.throws(()=>compileMotion({...spec,cue:{...cue,[field]:'constructor'}}))
const lift=compileMotion(spec)
assert.throws(()=>lift(NaN))
for(let i=0;i<120;i++){
  const {joints,action,object}=lift(i/24)
  if(object.held) assert.ok(joints.limbs.every(l=>l.graspAt))
  const stack=contactLayers(layers(joints),action.contactPlanes)
  for(const n of stack){
    if(['forearm','sleeve'].includes(n.slot))assert.ok(n.z<48)
    if(n.slot==='hand')assert.ok(n.z>48)
  }
}
assert.equal(talk([{offscreen:true,t:0,d:1,r:'a'}],'a',.5).speaking,false)
for(const factor of [.6,.84,1,1.18,1.5]){
  const avatar=rig(factor)
  const go=compileMotion({version:1,model:avatar,cue:{actor:avatar.id,action:'travel'}})
  for(const t of [5.5,11.5]){
    const a=go(t-.00001).joints,b=go(t).joints
    assert.ok(Math.abs(a.offset-b.offset)<.25)
    for(let i=0;i<2;i++)for(const key of ['arm','leg']){
      assert.ok(distance(a.limbs[i][key].tip,b.limbs[i][key].tip)<.25)
    }
  }
}
