import {pose,orient,contactError} from './integrity.mjs'
import {clearance} from './skeleton.mjs'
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

function liftHands(m,p,offset,base,depth,grasping,yaw=0,back=0){
 const hands={},reach=m.arm+m.fore,turn=orient(-yaw)
 const support=p.handPose!=null?p.handPose==='palm':p.grip==null||['support','pair'].includes(p.grip)
 for(const side of [-1,1]){
 const point=[offset+side*p.width,base-p.inset,depth]
 // Cups on a broad load follow the forearm down towards the support.
 // A handle retains its authored vertical shaft orientation.
 const slope=support ? .4+.5*ramp(point[1]/reach,.5,.9) : 0
 const grip=grasp(m,side,point,p,{angle:-side*(Math.PI/2+slope),yaw,pole:turn.rotate([side,.9,back])})
 grip.support=support
 const rest=[offset+side*(p.width+.25*reach),.78*reach,.08*reach]
 hands[side]=reachGrip(m,side,grip,turn.rotate(rest),grasping,-side*2.9)
 }
 return hands
}

// All environment planes are in the dropped actor's camera-local space.
// The load has a bottom pivot and width is the half-span between sockets.
export function bindLoad(m,action,item,p,reach=item.held?1:action.hands?.[1]?.reach??0){
 const {margin=m.span*.04,bounds={}}=p.contact
 const {width:w,height:h,shoulderGap=0}=p
 if(![w,h,p.inset,shoulderGap,margin,item.x,item.y,item.depth??p.depth,reach].every(Number.isFinite)||
    w<=0||h<=0||p.inset<0||p.inset>h||margin<0||shoulderGap<0||reach<0||reach>1||
    !bounds||typeof bounds!=='object'||Array.isArray(bounds)||Object.entries(bounds).some(([k,v])=>
      !['left','right','top','bottom','back','front'].includes(k)||!Number.isFinite(v)))throw RangeError('Invalid load contact')
 const {left=-Infinity,right=Infinity,top=-Infinity,bottom=Infinity,back=-Infinity,front=Infinity}=bounds
 const fit=(v,a,b)=>{
   if(a>b)throw RangeError('No room for load within bounds')
   return Math.min(b,Math.max(a,v))
 }
 const base=pose(m,action),r=Math.min(w,h/2)
 const shoulders=base.limbs.map(l=>l.arm.root)
 const x=fit(item.x,left+w,right-w)
 const y=fit(item.y,h+Math.max(top,Math.max(...shoulders.map(a=>a[1]))+shoulderGap),
             Math.min(bottom,m.floor-base.offset))
 // Stay in front of the chest and pelvis. The support contacts belong to
 // the hand sockets, so they do not exempt any part of the upper arm.
 const near=Math.max(back,Math.max(0,base.chest[2])+.58*m.span+margin)
 const depth=fit(item.depth??p.depth,near+r,front-r)
 const gap=(a,b,radius)=>clearance(a,b,radius,[x,y-h+r,depth],[x,y-r,depth],r)
 for(const backPole of [0,-.5,-1,-2]){
   const hands=liftHands(m,p,x,y,depth,reach,action.yaw,backPole)
   for(const side of [-1,1])if(action.hands?.[side]?.shape)hands[side].shape=action.hands[side].shape
   const next={...action,hands},solved=pose(m,next)
   if(solved.limbs.every(({side,arm,graspAt})=>arm.error<1e-6&&
      gap(arm.root,arm.root,.23*m.span)>=margin-1e-6&&
      gap(arm.root,arm.joint,.105*m.arm)>=margin-1e-6&&
      gap(arm.joint,arm.tip,.085*m.fore)>=-1e-6&&
      (reach!==1||contactError(solved,side,graspAt,1e-6).passed))){
     return {action:next,object:{...item,x,y,depth}}
   }
 }
 throw RangeError('No safe load grip within reach and bounds')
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
 const held=grasping>.9999
 const object={x:offset,y:base,up,held}
 const face=expression(up>.72?a.reaction??'Alarm':grasping>.64?'Effort':a.emotion??'Smirk')
 const action={...body,hands,face,contactPlanes:Object.fromEntries([-1,1].map(s=>[s,{depth:p.layer,wrap:true}]))}
 if(p.contact)return bindLoad(m,action,object,p,held?1:grasping)
 action.hands=liftHands(m,p,offset,base,p.depth,held?1:grasping)
 return {action,object}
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
