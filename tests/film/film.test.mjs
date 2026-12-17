import test from 'node:test';
import assert from 'node:assert/strict';
import {ease,curve} from '../../sdk/curves.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+' != '+b);
test('01: anticipation, overshoot and exact holds',()=>{
  const track=curve([[0,0,[.3,-1,.7,2]],[1,10,'hold'],[2,5]]);
  assert.ok(track(.1)<0 && track(.9)>10);
  close(track(.5),5);
  assert.deepEqual([-1,1,1.99,2,3].map(track),[0,10,10,5,5]);
  assert.throws(()=>curve([[0,0],[0,1]]));
  assert.throws(()=>ease(.1,[1,2,3,4]));
});
import {poseLibrary,bindPose} from '../../sdk/poses.mjs';
test('02: isolated controls and retargeting across two rigs',()=>{
  const pose=poseLibrary({open:{bend:0},closed:{bend:1}});
  const half=pose('open','closed',.5);
  assert.equal(bindPose(half,{bend:[0,90]}).bend,45);
  assert.equal(bindPose(half,{bend:[0,-60]}).bend,-30);
  half.bend=1;
  assert.equal(pose('open').bend,0);
  assert.throws(()=>pose('toString'));
  assert.throws(()=>poseLibrary({a:{x:1},b:{y:0}}));
});
import {handPose,shapeHand,drawGrip} from '../../sdk/hand.mjs';
test('03: independent articulation, corrective without bone stretch and depth',()=>{
  const spec=Array.from({length:5},(_,i)=>({origin:[i,0],lengths:[4,3,2],
    rest:[0,0,0],closed:[.8,.7,.4]}));
  const controls=handPose('point');
  const a=shapeHand(spec,controls,[{digit:1,joint:3,delta:[1,2],weight:.5}]);
  assert.deepEqual(a.skin[1][3],[10.5,1]);
  assert.deepEqual(a.chains[1][3],[10,0]);
  const b=shapeHand(spec,{...controls,index:1});
  assert.notDeepEqual(a.chains[1],b.chains[1]);
  assert.deepEqual(a.chains[2],b.chains[2]);
  let order='';
  drawGrip({back:()=>order+='b',front:()=>order+='f',object:()=>order+='o'});
  assert.equal(order,'bof');
  assert.throws(()=>shapeHand(spec,{...controls,ring:2}));
});
import {attachment,compose,matchArm} from '../../sdk/spaces.mjs';
test('04: moving spaces preserve contact at switch and out-of-order seeks',()=>{
  const source=t=>[10+t,3,.1*t], target=t=>[15*t,-t,t*.6];
  const item=attachment(source,[0,3,.5],[{at:1,parent:target},{at:3,parent:source}]);
  const end=item(4);
  for (const t of [1,3]) item(t).forEach((x,i)=>close(x,item(t-1e-8)[i]));
  assert.deepEqual(item(4),end);
  const arm={root:[0,0],rest:[0,6],target:[6,0],lengths:[5,5]};
  assert.deepEqual(matchArm({...arm,weight:0}).end,arm.rest);
  assert.deepEqual(matchArm(arm).end,arm.target);
  assert.ok(matchArm({...arm,target:[15,0]}).miss>4);
  assert.throws(()=>compose([],[]));
});
import {container} from '../../sdk/containers.mjs';
test('05: hinge, sliding drawer and fit constraints',()=>{
  const spec={size:[80,72],opening:[0,-30],travel:[0,0],hinge:Math.PI,latch:[0,25]};
  const lid=container(spec);
  assert.ok(lid.fits([72,45])&&!lid.fits([101,65]));
  close(lid.sample(1).latch[1],-55);
  const drawer=container({...spec,travel:[50,0],hinge:0});
  close(drawer.sample(.5).latch[0],25);
  assert.throws(()=>lid.sample(1.02));
});
import {extract} from '../../sdk/extract.mjs';
const asset=container({size:[80,75],opening:[0,-30],hinge:Math.PI,travel:[0,0]});
const options={asset,size:[72,45],duration:4,latchLength:44,
  reach:[0,-100,3],exit:[0,-75,0],socket:[65,-110,.3],grasp:[4,-25,3]};
test('06: latch, lid, enter, grip, rigid pull, close in order',()=>{
  const sample=extract(options);
  assert.equal(sample(0).open,0);
  assert.equal(sample(1.6).open,1);
  assert.equal(sample(2).held,false);
  const last=sample(4);
  for(let i=60;i<=100;i++){
    const f=sample(i*.04);
    f.offset.forEach((v,k)=>close(v,last.offset[k]));
    if(f.inside) close(f.open,1);
  }
  assert.equal(last.open,0);
  last.prop.forEach((v,k)=>close(v,options.socket[k]));
  assert.equal(extract({...options,autoClose:false})(4).open,1);
  assert.throws(()=>extract({...options,size:[99,5]}));
  assert.throws(()=>extract({...options,exit:[0,0,0]}));
});
import {layers,squash} from '../../sdk/acting.mjs';
test('07: layered weight shifts, delay and area-preserving squash',()=>{
  const keys=[[0,0],[1,1]];
  const read=layers([{control:'head',keys},{control:'hip',keys,lag:.5}]);
  const pose=read(.5,{head:3});
  close(pose.head,3.5);
  close(pose.hip,0);
  for(const v of [-1,.08,.9]) {const [x,y]=squash(v);close(x*y,1)}
});
import {expression} from '../../sdk/performance-face.mjs';
test('08: eyes lead head, gaze clamped and eyelids recover',()=>{
  const keys=[[0,0],[.12,2]];
  const face=expression({tracks:[{control:'gaze',keys},{control:'turn',keys,lag:.14}],blinks:[1]});
  assert.equal(face(.12).gaze,1);
  assert.equal(face(.12).turn,0);
  assert.equal(face(1).blink,1);
  assert.equal(face(1.14).blink,0);
  assert.equal(face(1.14,{speech:3}).speech,1);
});
import {bakeKey,encodeTrack,decodeTrack} from '../../sdk/bake-cache.mjs';
test('09: absolute snapshots reject corrupt and cross-tier data',async()=>{
  const cfg={inputs:['fabric','solver'],fps:30,frames:2,level:0};
  const key=await bakeKey(cfg),data=await encodeTrack(key,[[0],[3]]);
  assert.deepEqual((await decodeTrack(data,key,2))[1],[3]);
  await assert.rejects(decodeTrack(data,await bakeKey({...cfg,level:1}),2));
  await assert.rejects(decodeTrack(data.replace('[3]','[2]'),key,2));
  await assert.rejects(decodeTrack(data,key,1));
  assert.notEqual(key,await bakeKey({...cfg,inputs:['modified','solver']}));
});
import {editList} from '../../sdk/shots.mjs';
test('10: precise cuts and camera on the last frame',()=>{
  const edit=editList([{frames:35,source:12,view:'a',camera:{x:[[0,3],[1,6]]}},
    {frames:1,source:7,view:'b'}]);
  assert.equal(edit.frames,36);
  assert.equal(edit.read(35).source,7);
  assert.equal(edit.read(34).camera.x,6);
  assert.throws(()=>edit.read(36));
});
import {filmPlan} from '../../sdk/film.mjs';
import {tiers} from '../../sdk/performance.mjs';
test('11: five budgets, same action clock, no dropped beats',()=>{
  const shots=[{view:'action',source:0,frames:120}];
  const plans=tiers.map(t=>filmPlan(shots,[t]));
  for(let i=0;i<120;i++){
    const state=extract(options)(i/30);
    for(const p of plans) assert.deepEqual(extract(options)(p.read(i).source/30),state);
  }
  assert.equal(filmPlan(shots,['advanced','light']).name,'advanced');
  assert.ok(plans[0].budget.substeps<plans[4].budget.substeps);
  assert.throws(()=>filmPlan(shots,[]));
});
import {Group,BoxGeometry,Mesh,MeshStandardMaterial,Matrix4} from 'three';
import {propPass} from '../../sdk/prop-pass.mjs';
test('12: nested prop stays in its own space, one geometry per animation',()=>{
  const root=new Group();
  root.position.x=45;
  const mesh=new Mesh(new BoxGeometry(2,2,2),new MeshStandardMaterial());
  mesh.position.x=1;
  root.add(mesh);
  const pass=propPass(root,[new Matrix4(),new Matrix4().makeTranslation(.1,0,0)],{width:64,height:64,span:5});
  assert.equal(pass.parts.length,1);
  assert.equal(pass.parts[0].faces.length,12);
  assert.equal(Math.max(...pass.parts[0].vertices.map(v=>v[0])),2);
  close(pass.transforms[1][12],.1);
});
test('reject clipped presentation, malformed socket and non-list tiers',()=>{
  assert.throws(()=>extract({...options,socket:[0,0,0]}));
  assert.throws(()=>extract({...options,socket:[0,-120]}));
  assert.throws(()=>filmPlan([],'non-ultra'));
});
import {handPoseNames,contactFinger} from '../../sdk/hand.mjs';
test('30 unique hand poses with independent controls',()=>{
  const poses=handPoseNames.map(name=>handPose(name));
  assert.equal(new Set(poses.map(p=>JSON.stringify(p))).size,30);
  for(const pose of poses) {
    assert.equal(Object.keys(pose).length,5);
    assert.ok(Object.values(pose).every(n=>n>=0&&n<=1));
  }
});
test('contact respects pad angle, reach and segment lengths',()=>{
  for(const side of [1,-1]){
    const spec={origin:[0,0],lengths:[8,7,5]};
    const {points,miss}=contactFinger(spec,[12,5],Math.PI/2,side);
    close(miss,0);
    close(points[3][0],12);close(points[3][1],5);
    points.slice(1).forEach(([x,y],i)=>close(Math.hypot(x-points[i][0],y-points[i][1]),spec.lengths[i]));
    assert.ok(contactFinger(spec,[40,4],0,side).miss>10);
  }
});
