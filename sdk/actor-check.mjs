// Run before narration. The duration comes from speech, so check authored
// boundaries and interpolated poses throughout the animation tracks.
import {readFileSync} from 'node:fs';
import {skeleton,track} from './pose.mjs';

function checkSolid(s) {
  if(![s.width,s.height,s.depth].every(n=>Number.isFinite(n)&&n>0&&n<=8000))
    throw Error('Invalid size');
  if(!['box','cylinder','sphere','mesh','profile'].includes(s.shape??'box'))throw Error('Invalid shape');
  if(s.shape==='mesh'){
    const v=s.triangles;
    if(!Array.isArray(v)||!v.length||v.length%9||v.length>900000||!v.every(Number.isFinite))
      throw Error('Invalid triangle data');
    for(let i=0;i<3;i++){
      if(!v.some((n,j)=>j%3===i&&n!==v[i]))throw Error('Flat mesh');
    }
  }
  if(s.shape==='profile'){
    const points=s.profile;
    if(!Array.isArray(points)||points.length<2||points.length>128||
      points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||p[0]<0)||
      !points.some(p=>p[0]>0)||!points.some(p=>p[1]!==points[0][1]))throw Error('Invalid profile');
  }
}
function validate({action={},world3d,actor},skins) {
  const times=new Set([0]);
  function audit(value,positive=false){
    if(value===undefined)return;
    const keys=Array.isArray(value)?value:[[0,value]];
    if(keys.length>512)throw Error('Too many keys');
    track(keys,0);
    for(const [time,n] of keys){
      if(time<0||time>3600||positive&&n<=0)throw Error('Invalid key');
      times.add(time);
    }
  }
  for(const k of ["offset","gain","open","wide"])audit(action.sync?.[k]);
  for(const k of ['turn','tilt','smile','surprise','gaze','x','y','scale','travel','weightShift'])audit(action[k],k==='scale');
  if(world3d){
    if(world3d.transparent!==undefined&&typeof world3d.transparent!=="boolean")throw Error("Invalid transparency");
    for(const k of ['zoom','intensity','pan','tilt'])audit(world3d[k],k==='zoom');
    for(const item of world3d.set??[]){
      checkSolid(item);
      if(![item.x,item.y,item.z,item.yaw??0].every(Number.isFinite))throw Error('Invalid placement');
    }
  }
  for(const item of action.props??[]){
    checkSolid(item);
    if(item.hand!==undefined&&!['left','right'].includes(item.hand))throw Error('Unknown hand');
    for(const k of ['x','y','angle'])audit(item[k]);
    for(const t of [item.pickup,item.release])if(t!==undefined){
      if(!Number.isFinite(t)||t<0||t>3600)throw Error('Invalid time');
      times.add(t);
    }
  }
  const marks=[...times].sort((a,b)=>a-b);
  for(const [i,t] of marks.entries()){
    for(let j=0;j<8;j++)skeleton(skins[actor.revision],action,t+((marks[i+1]??t)-t)*j/8);
  }
}
const {scenes,skins}=JSON.parse(readFileSync(0,'utf8'));
for(const scene of scenes)validate(scene,skins);
