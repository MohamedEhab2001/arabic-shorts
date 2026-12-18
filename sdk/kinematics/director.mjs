import {brace,ramp} from './dynamics.mjs'
import {grasp} from './objects.mjs'
import {behavior} from './behavior.mjs'
import {seated,stairs,travel} from './travel.mjs'
import {expression} from './expression.mjs'
export function director(actors,objects,extensions={}){
 const commands={react:(m,p,t,a)=>({action:behavior(m,t,a.traits,a.event,a.side)}),
 sit:(m,p,t,a)=>seated(m,ramp(t,.5,2)*(1-ramp(t,3,4.6))),
 climb:(m,p,t,a)=>stairs(m,t,a.options),travel:m=>({sample:travel(m)}),
 lift:(m,p,t,a)=>{
 const grasping=ramp(t,.1,.85)*(1-ramp(t,4.22,4.98))
 const up=ramp(t,.9,2)*(1-ramp(t,3.28,4.15))
 const ratio=a.weight??p.mass,offset=p.offset??0
 const body=brace(m,ratio*grasping,offset,up)
 const base=Math.max(p.support-p.travel*up-body.drop,(p.height??0)+(p.shoulderGap??0)), hands={}
 for(const side of [-1,1]){
 const point=[offset+side*p.width,base-p.inset,p.depth]
 const grip=grasp(m,side,point,p,{angle:-side*Math.PI/2,radius:p.radius,pole:[side,1,-.3]})
 hands[side]=grasping>.9999?grip:{kind:'open',angle:-side*Math.PI/2,at:grip.at.map((v,i)=>v*grasping+[offset+side*(p.width+48),.78*(m.arm+m.fore),15][i]*(1-grasping))}
 }
 const face=expression(up>.72?a.reaction??'Alarm':grasping>.64?'Effort':a.emotion??'Smirk')
 return {action:{...body,hands,face,contactPlanes:Object.fromEntries([-1,1].map(s=>[s,{depth:p.layer,wrap:true}]))},object:{x:offset,y:base,up,held:grasping>.9999}}
 },...extensions}
 return spec=>{
 if(!spec||!Object.hasOwn(actors,spec.actor)||
    (spec.target!=null&&!Object.hasOwn(objects,spec.target)))throw Error('unregistered actor, action or target')
 if(spec.action==='lift'){
   const target=objects[spec.target]
   if(!target||!['mass','width','depth','inset','support','travel','layer'].every(k=>Number.isFinite(target[k]))||
      target.width<=0||target.travel<0||target.mass<0||
      !Number.isFinite(spec.weight??target.mass)||(spec.weight??target.mass)<0)throw Error('invalid lift target')
 }
 const m=actors[spec.actor],fn=commands[spec.action],p=objects[spec.target]
 if(!m||!Object.hasOwn(commands,spec.action)||(spec.target&&!p)||spec.action==='lift'&&!p)throw Error('unregistered actor, action or target')
 if(spec.action==='travel'){const sample=fn(m).sample;return t=>({action:sample(t)})}
 return t=>fn(m,p,t,spec)
 }
}
