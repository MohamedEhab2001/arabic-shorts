import {carrier} from './carrier.mjs'
import {skeleton,avoidTorso,chain} from './skeleton.mjs'
import {makeHand,drawArticulatedHand,gripCenter,validateContact} from './digits.mjs'
// Actor space in design units. +Y down, +Z toward viewer. Anatomical left is +X.
export const sides=[-1,1]
export function bind(profile,paint){
 if(!profile.id||!['arm','fore','thigh','shin','span','hip'].every(k=>Number.isFinite(profile[k])&&profile[k]>0))throw Error('measurements')
 for(const slot of ['head','body','leg','shoe','sleeve','forearm','hand','accessory'])if(typeof paint[slot]!=='function')throw Error(slot)
 const spec=freeze(structuredClone(profile))
 return {spec,draw(ctx,pose,parts){
  for(const item of parts){ctx.save();try{paint[item.slot](ctx,spec,pose,item)}finally{ctx.restore()}}
 }}
}
const {hypot,cos,sin,PI,sqrt,min,max,abs}=Math
export const plus=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k)
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>mul(a,1/(hypot(...a)||1))
export const distance=(a,b)=>hypot(...sub(a,b))
export function solve(root,goal,pole,a,b,limit=151){
 if(!(a>0&&b>0&&limit>0&&limit<180)||![root,goal,pole].every(v=>v.length===3&&v.every(Number.isFinite)))throw Error('chain')
 const v=sub(goal,root),n=hypot(...v),axis=n?unit(v):[0,1,0]
 const d=min(a+b,max(n,sqrt(a*a+b*b+2*a*b*cos(limit*PI/180))))
 let bend=sub(pole,mul(axis,dot(axis,pole)))
 if(hypot(...bend)<1e-5){let t=abs(axis[0])<.85?[1,0,0]:[0,0,1];bend=sub(t,mul(axis,dot(axis,t)))}
 const x=(d*d+a*a-b*b)/(2*d)
 return {root,joint:plus(plus(root,mul(axis,x)),mul(unit(bend),sqrt(max(0,a*a-x*x)))),tip:plus(root,mul(axis,d)),error:abs(n-d)}
}
export const wrap=a=>((a+540)%360+360)%360-180
export function orient(yaw,look=yaw){
 if(!Number.isFinite(yaw+look))throw Error('direction')
 const turn=yaw*PI/180,c=cos(turn),s=sin(turn)
 return {yaw,head:yaw+max(-42,min(42,wrap(look-yaw))),c,s,rotate:([x,y,z])=>[x*c+z*s,y,z*c-x*s]}
}
export function gait(t,run=false,measurements={}){
 const total=(measurements.thigh??115)+(measurements.shin??114)
 const cfg=measurements.locomotion?.[run?'run':'walk']??{}
 const period=cfg.period??(run?.70:1.12),support=cfg.support??(run?.36:.62)
 const stride=total*(cfg.strideRatio??(run?.79:.49)),lift=total*(cfg.liftRatio??(run?.36:.13))
 const phase=((t/period)%1+1)%1
 const smooth=p=>p*p*(3-2*p)
 const legs=sides.map(side=>{
 const u=(phase+(side===1?.5:0))%1,plant=u<support
 const p=plant?0:(u-support)/(1-support)
 // Smooth recovery follows toe-off then accelerates toward next strike.
 const z=stride*(plant?.5-u/support:smooth(p)-.5)
 const swingLift=plant?0:lift*sin(p*PI)**1.5
 const pitch=plant?(-.16+.63*smooth(u/support)):(.47*cos(PI*p)-.16*sin(PI*p))
 return {side,plant,lift:swingLift,z,pitch,phase:u}
 })
 // Highest point during unsupported flight (both feet off ground).
 const half=(phase*2)%1,cycleSupport=2*support
 const flight=run&&half>cycleSupport?sin(PI*(half-cycleSupport)/(1-cycleSupport)):0
 const bounce=run?13*sin(PI*min(1,half/cycleSupport))*(half<cycleSupport?1:0)-18*flight:4*cos(4*PI*(phase-support/2))
 return {legs,advance:stride*t/(support*period),bounce,swing:sin(2*PI*(phase+.09)),phase,flight:legs.every(f=>!f.plant),speed:stride/(support*period),support}
}
function freeze(o){
 if(o&&typeof o==='object'){for(const v of Object.values(o))freeze(v);Object.freeze(o)}
 return o
}
export function identity(p){
 if(!p.id||!p.revision||!p.palette||!Object.keys(p.palette).length||!Array.isArray(p.gear))throw Error('identity')
 const ids=new Set()
 for(const {id,anchor} of p.gear){
 if(!id||ids.has(id)||!['wrist','hip','neck','chest'].includes(anchor))throw Error('gear')
 ids.add(id)
 }
 return freeze(structuredClone(p))
}
export function match(reference,candidate){
 for(const k of Object.keys(reference))if(JSON.stringify(reference[k])!==JSON.stringify(candidate[k]))throw Error('model drift '+k)
 return true
}
export function layers(pose,extras=[]){
 const nodes=[{slot:'body',z:0},{slot:'head',z:47},...extras]
 const torsoDepth=pose.dir?18:9
 for(const limb of pose.limbs){
 const {side,arm,leg}=limb
 function push(slot,z){nodes.push({slot,side,z})}
 const depthLeg=(leg.tip[2]+(leg.joint?.[2]??leg.tip[2]))/2
 push('leg',-130+depthLeg*.34);push('shoe',-129+depthLeg*.34)
 const shoulder=arm.root[2],tip=arm.tip[2]
 const depth=shoulder< -9 && !(arm.joint?.[2]>torsoDepth && limb.hand?.reach>0)?-30:11
 push('sleeve',depth)
 const mid=arm.joint?.[2]??shoulder
 const fore=tip>torsoDepth?max(22,tip):tip< -torsoDepth?(mid+tip)/2-3:depth+1
 push('forearm',fore)
 push('hand',fore+2)
 }
 if(nodes.some(x=>!Number.isFinite(x.z)))throw Error('depth')
 return nodes.sort((a,b)=>a.z-b.z)
}
export function hand(side,kind,angle,options={}){return makeHand(side,kind,angle,options)}
export function drawHand(c,h,fill,edge,options){return drawArticulatedHand(c,h,fill,edge,options)}
// A grip anchor is the center of the actual collider, NOT the wrist.
export function contactError(pose,side,anchor,tolerance=1){
 const l=pose.limbs.find(x=>x.side===side)
 if(!l?.hand.object)throw Error('no grip')
 const residual=distance(plus(l.arm.tip,gripCenter(l.hand)),anchor)
 const contact=validateContact(l.hand,{required:5})
 return {...contact,residual,passed:contact.passed&&residual<=tolerance}
}
export function attach(spec,pose){
 return spec.gear.map(gear=>{
 const side=gear.side??1
 const limb=pose.limbs.find(v=>v.side===side),a=limb.arm
 let at,z
 if(gear.anchor==='hip'&&gear.motion==='bag'){
   const mount=carrier(spec,pose,gear)
   return {slot:'accessory',gear,side:mount.side,at:mount.at,z:mount.z,mount}
 }
 if(gear.anchor==='wrist'){
 const back=sub(a.joint,a.tip),projected=hypot(back[0],back[1])
 const length=hypot(...back),margin=17*(limb.hand?.spec.scale??1)
 // Reserve visible space for the band on a foreshortened forearm.
 const inset=min(.72*length,margin*length/max(.001,projected))
 at=plus(a.tip,mul(unit(back),gear.offset??inset))
 z=layers(pose).find(n=>n.side===side&&n.slot==='forearm').z+1
 }else{
 const loc=gear.position??[0,0,0]
 at=pose.dir.rotate(loc)
 z=gear.anchor==='neck'?36:gear.anchor==='hip'?(at[2]<-10?-15:6):4
 }
 return {slot:'accessory',gear,side,at,z}
 })
}
export function pose(m,{yaw=0,look=yaw,time=0,move='',drop=0,lean=0,hands={},face={},...props}={}){
 const dir=orient(yaw,look),walk=move?gait(time,move==='run',m):null,run=move==='run'
 if(walk&&props.blend!=null){
 const a=gait(props.walkTime,false,m),b=gait(props.runTime,true,m),v=props.blend
 for(const k of ['bounce','swing'])walk[k]=a[k]*(1-v)+b[k]*v
 for(let i=0;i<2;i++)for(const k of ['z','pitch','lift'])walk.legs[i][k]=a.legs[i][k]*(1-v)+b.legs[i][k]*v
 }
 const drive=props.drive??1,tx=props.torsoX??0
 if(walk&&drive<1){
 walk.bounce*=drive;walk.swing*=drive
 for(const foot of walk.legs){
 foot.z*=drive;foot.lift*=drive;foot.pitch*=drive
 if(!drive)foot.plant=true
 if(props.turnPhase){const u=min(1,max(0,props.turnPhase*2-(foot.side===1?0:1)))
 foot.lift+=(m.thigh+m.shin)*.12*sin(PI*u)**2;foot.plant=foot.lift<.001}
 }}
 const hipY=m.pelvisY??146,sole=m.ankleHeight??36
 const footHeight=f=>sole+(run?12*max(0,sin(f.pitch)):0)
 const needed=walk?max(...walk.legs.map(f=>m.floor-hipY-footHeight(f)-f.lift-sqrt(max(0,(m.thigh+m.shin-.1)**2-f.z**2-9)))):0
 const offset=max(needed,drop+(walk?.bounce||0)),floor=m.floor-offset
 const rig=props.rig?skeleton(m,{...props.rig,yaw:0}):null
 const chest=rig?.chest??[tx,0,lean],limbs=sides.map((side,j)=>{
 const foot=walk?.legs[j]||{lift:0,z:0,pitch:0,plant:true}
 const leg=solve(rig?.legs[side].root??[side*m.hip,hipY,0],props.feet?.[side]??[side*(props.stance??(m.hip+3))-(props.shift||0),floor-footHeight(foot)-foot.lift,foot.z],[(props.kneeOut??.065)*side,0,1],m.thigh,m.shin,142)
 const target=hands[side]||{},swing=side*(walk?.swing||0)
 let wrist=target.at||[side*(m.span+18*(m.arm+m.fore)/194),(m.restReach??Math.min(188,(m.arm+m.fore)*.95))-22*swing*swing,lean+(12+swing*65)*(m.arm+m.fore)/194]
 if((run||props.blend!=null)&&!target.at&&!target.graspAt){
 const relaxed=wrist
 // Counter-swing to the opposite leg: continuous shoulder and elbow angles
 // instead of driving a distant wrist through a stick-figure pose.
 const shoulder=-.33+swing*.71,elbow=1.36+.27*swing
 const upper=[side*m.span+side*10,cos(shoulder)*m.arm,lean+sin(shoulder)*m.arm]
 wrist=[upper[0]+side*5,upper[1]+cos(shoulder+elbow)*m.fore,upper[2]+sin(shoulder+elbow)*m.fore]
 if(props.blend!=null)wrist=wrist.map((x,i)=>relaxed[i]*(1-props.blend)+x*props.blend)
 }
 const fixedAngle=target.angle??0
 const opts={spec:m.hand,twist:target.twist??yaw*PI/180,object:target.object,close:target.close,digits:target.digits,spread:target.spread}
 const boundHand=target.object?hand(side,target.kind||'hold',fixedAngle,opts):null
 if(target.graspAt){
 if(!boundHand||target.angle==null)throw Error('object grip needs angle')
 wrist=sub(target.graspAt,orient(-yaw).rotate(gripCenter(boundHand)))
 }
 if(run&&drive<1&&!target.at&&!target.graspAt)wrist=wrist.map((w,i)=>w*drive+(1-drive)*[side*(m.span+20),(m.arm+m.fore)*.90,lean+14][i])
 const shoulder=rig?.arms[side].root??[side*m.span+tx,0,lean],pole=target.pole||[.4*side,.52,-1]
 if(rig&&!target.at&&!target.graspAt&&!run)wrist=plus(shoulder,[side*19,.87*(m.arm+m.fore),12])
 const arm=target.fk?chain(shoulder,m.arm,m.fore,target.fk):props.clearance?avoidTorso(shoulder,wrist,pole,m.arm,m.fore,[chest,[0,hipY,0]],props.clearance,side):solve(shoulder,wrist,pole,m.arm,m.fore)
 const project=v=>dir.rotate(v)
 const rotate=chain=>({...chain,root:project(chain.root),joint:project(chain.joint),tip:project(chain.tip)})
 const projected=rotate(arm),v=sub(projected.tip,projected.joint)
 const foreAngle=Math.atan2(v[0],-v[1]),difference=(target.angle??foreAngle)-foreAngle
 const bend=Math.atan2(sin(difference),cos(difference))
 const flexLimit=target.planted?PI:.63+.72*(target.reach??0)**3
 const angle=foreAngle+max(-flexLimit,min(flexLimit,bend))
 const h=boundHand||hand(side,target.kind||(run?'hold':'rest'),angle,opts)
 h.planted=Boolean(target.planted)
 h.support=Boolean(target.support??(target.object && target.shape==='palm'))
 h.reach=target.reach??(h.object?1:0)
 return {side,arm:projected,leg:rotate(leg),footYaw:yaw,foot,hand:h,target:project(wrist),graspAt:target.graspAt&&project(target.graspAt)}
 })
 return {dir,limbs,rig,offset,face,props,time,move,chest:dir.rotate(chest),gait:walk}
}
export function audit(m,p){
 const faults=[]
 if(abs(wrap(p.dir.head-p.dir.yaw))>42.01)faults.push('neck')
 for(const {arm,leg,footYaw,hand,side} of p.limbs){
 if(abs(wrap(footYaw-p.dir.yaw))>12)faults.push('foot')
 if(hand.side!==side||hand.digits.length!==5||hand.joints.some((d,i)=>d.points.slice(1).some((p,j)=>abs(distance(p,d.points[j])-hand.spec.lengths[i][j])>1e-7)))faults.push('hand')
 for(const [bone,a,b] of [[arm,m.arm,m.fore],[leg,m.thigh,m.shin]]){
 if(![...bone.root,...bone.tip,...bone.joint,hand.angle].every(Number.isFinite))faults.push('numeric')
 if(abs(distance(bone.root,bone.joint)-a)>.001||abs(distance(bone.joint,bone.tip)-b)>.001)faults.push('length')
 if(bone.error>1)faults.push(bone===arm?'reach':'plant')
 }
 }
 return faults
}

export function grip(pose,side,anchor,tolerance=1){
 const limb=pose.limbs.find(l=>l.side===side)
 if(!limb||!anchor.every(Number.isFinite)||anchor.length!==3)throw Error('anchor')
 const residual=distance(limb.arm.tip,anchor)
 if(!(residual<=tolerance))throw Error('miss '+residual)
 return residual
}
// Bind a wrist to an object in the common presentation space.
export function target(anchor,base,scale,yaw,drop=0){
 if(!(scale>0))throw Error('scale')
 const v=mul(sub(anchor,base),1/scale)
 v[1]-=drop
 return orient(-yaw).rotate(v)
}
export function verifySupport(points,center){
 if(points.length<2||!points.flat().every(Number.isFinite)||!center.every(Number.isFinite))throw Error('support')
 const x=points.map(p=>p[0])
 if(min(...x)>center[0]||max(...x)<center[0])throw Error('unbalanced')
 return true
}
