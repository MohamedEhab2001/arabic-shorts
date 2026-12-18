import {brace,ramp} from './dynamics.mjs'
import {grasp} from './objects.mjs'
import {makeHand} from './digits.mjs'
import {behavior} from './behavior.mjs'
import {seated,stairs,travel} from './travel.mjs'
import {expression} from './expression.mjs'

// Seekable approach and release. Match the solved joint angles before binding
// the socket so a reaching hand never snaps from a full fan to a closed grip.
export function reachGrip(m,side,grip,rest,reach,restAngle){
 if(reach>=1)return {...grip,reach:1}
 const spec=m.hand,curl=ramp(reach,.5,1)
 const relaxed=makeHand(side,'rest',restAngle,{spec})
 const closed=makeHand(side,'hold',grip.angle,{spec,object:grip.object})
 const digits=Object.fromEntries(closed.joints.map((d,i)=>{
 const start=relaxed.joints[i]
 return [d.name,{angles:start.angles.map((a,j)=>a+(d.angles[j]-a)*curl),
 opposition:start.opposition+(d.opposition-start.opposition)*curl}]
 }))
 const delta=grip.angle-restAngle
 return {kind:'rest',reach,support:grip.support,twist:grip.twist,spread:.14*(1-curl),digits,
 angle:restAngle+reach*Math.atan2(Math.sin(delta),Math.cos(delta)),pole:grip.pole,
 at:rest.map((x,i)=>x+(grip.at[i]-x)*reach)}
}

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
 const reach=m.arm+m.fore,held=grasping>.9999
 const support=p.handPose!=null?p.handPose==='palm':p.grip==null||['support','pair'].includes(p.grip)
 for(const side of [-1,1]){
 const point=[offset+side*p.width,base-p.inset,p.depth]
 // Cups on a broad load follow the forearm down towards the support.
 // A handle retains its authored vertical shaft orientation.
 const slope=support ? .4+.5*ramp(point[1]/reach,.5,.9) : 0
 const grip=grasp(m,side,point,p,{angle:-side*(Math.PI/2+slope),pole:[side,.9,0]})
 grip.support=support
 const rest=[offset+side*(p.width+.25*reach),.78*reach,.08*reach]
 hands[side]=reachGrip(m,side,grip,rest,held?1:grasping,-side*2.9)
 }
 const face=expression(up>.72?a.reaction??'Alarm':grasping>.64?'Effort':a.emotion??'Smirk')
 return {action:{...body,hands,face,contactPlanes:Object.fromEntries([-1,1].map(s=>[s,{depth:p.layer,wrap:true}]))},object:{x:offset,y:base,up,held}}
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
