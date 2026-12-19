// Sagittal fall, +Y down. One toe catches, knees take the load, then both
// palms brace. The floor is y=0. All distances use the actor's design units.
import {ramp} from './dynamics.mjs'
const {sin,cos,PI,acos,min,max,exp,sinh,cosh}=Math
const rad=PI/180
const mix=(a,b,k)=>a+(b-a)*k
const clamp=(x,a,b)=>max(a,min(x,b))
const rotate=([x,y],a)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)]
const add=([x,y],[a,b])=>[x+a,y+b]
const at=(p,l,a)=>add(p,[l*sin(a),l*cos(a)])
// Closed form of a damped oscillator with continuity of angular velocity.
function spring(t,initial,rest,v,decay,frequency){
 const a=initial-rest,b=(v+decay*a)/frequency
 return rest+exp(-decay*t)*(a*cos(frequency*t)+b*sin(frequency*t))
}

export function fall(m,t,{
 direction=1,toe=m.rig?.appearance?.style?.fall?.toe??1.36*m.ankleHeight,
 kneeRadius=m.rig?.appearance?.style?.fall?.kneeRadius??m.thigh*.083,
 palmRadius=m.rig?.appearance?.style?.fall?.palmRadius??(m.hand?.scale??1)*7
}={}){
 const {thigh:T,shin:S,arm,fore,hip,span,ankleHeight:A,pelvisY:P}=m
 if(![m.floor,T,S,arm,fore,hip,span,A,P,toe,kneeRadius,palmRadius].every(v=>v>0&&Number.isFinite(v))||
   ![1,-1].includes(direction)||!Number.isFinite(t)||kneeRadius>=A)throw RangeError('fall dimensions')
 t=clamp(t,0,1)
 const R=arm+fore
 const release=.12,kneeTime=.50,brace=.565,second=.602
 // At first palm contact retain enough reach to brake with a bent elbow.
 const bend=13*rad,restHeight=T*cos(bend)+kneeRadius
 const catchAngle=acos(clamp((.88*R+palmRadius-restHeight)/P,.25,.63))
 const rate=2.62/brace,scale=catchAngle/(cosh(rate*brace)-1)
 const speed=scale*rate*sinh(rate*brace)
 // The second palm adds damping progressively, leaving both wrist anchors
 // and angular momentum at first contact unchanged. Settle at the rise pose.
 const rest=min(79*rad,catchAngle+15*rad)
 const recoil=u=>spring(u-brace,catchAngle,rest,speed,10,21)
 function pitch(u){
   if(u<=brace)return scale*(cosh(rate*u)-1)
   const damping=exp(-6*max(0,u-second)*ramp(u,second,.68))
   const braced=rest+(recoil(u)-rest)*damping-5*rad*ramp(u,.79,.98)
   return mix(braced,recoil(1)-5*rad,ramp(u,.93,1))
 }
 const ankle=a=>[toe-toe*cos(a)+A*sin(a),-A*cos(a)-toe*sin(a)]
 const limit=a=>acos(clamp((ankle(a)[1]+kneeRadius)/S,-1,1))
 const contactA=pitch(kneeTime),contactShin=limit(contactA)
 const kneeAnchor=at(ankle(contactA),-S,-contactShin)
 const initialY=-A-S*cos(13*rad)-T*cos(16*rad)
 const impactY=kneeAnchor[1]-T*cos(bend)
 function body(u){
   const angle=pitch(u),a=ankle(angle)
   // Short hip recoil ends when the second knee joins the first.
   const thigh=u<kneeTime?(16+3*ramp(u,.04,.21)-6*ramp(u,.21,kneeTime))*rad:
     spring(min(.09,u-kneeTime),13*rad,8*rad,0,39,38)
   // Roll over the toe, then drop the pelvis under constant acceleration.
   // Solve g from the rig's drop distance and the available flight time.
   // Constrain the shin to the planted boot instead of stretching the leg.
   let knee=kneeAnchor
   if(u<kneeTime){
     const h=u/kneeTime
     const roll=mix(13*rad,limit(angle),(cosh(2.55*h)-1)/(cosh(2.55)-1))
     const flight=max(0,(u-release)/(kneeTime-release))
     const y=mix(initialY,impactY,flight*flight)+T*cos(thigh)
     const shin=acos(clamp((a[1]-min(y,-kneeRadius))/S,-1,1))
     knee=at(a,-S,-mix(roll,shin,ramp(u,release,.26)))
   }
   const center=at(knee,-T,thigh)
   return {angle,center,knee,thigh,shoulder:add(center,rotate([0,-P],angle))}
 }
 const {angle,center,knee,thigh,shoulder}=body(t)
 const feet={},hands={},ankleRotation={},plants=[]
 const point=([x,y])=>[direction*x,y]
 const plant=(part,side,xy)=>plants.push({part,side,world:point(xy)})
 // Inverse of the hip transform and 90 degree camera yaw.
 const local=([x,y],width)=>{
   const [dx,dy]=rotate([x-center[0],y-center[1]],-angle)
   return [width,P+dy,dx]
 }
 const swing=sin(PI*ramp(t,release,.74))
 const kick=t<kneeTime?0:sin(PI*ramp(t,kneeTime,.77))
 const lag=-.23*sin(PI*ramp(t,.29,.59))
 for(const s of [-1,1]){
   const lead=s===-1
   const kn=lead?knee:at(center,T,-thigh+lag)
   // The supporting ankle stops at knee impact. The other boot gets a
   // separate pitch and kicks up before its toe returns to the floor.
   const boot=lead?min(angle,contactA):mix(angle,72*rad,ramp(t,.51,.77))
   ankleRotation[s]=boot-angle
   const low=acos(clamp((ankle(boot)[1]-kn[1])/S,-1,1))
   const alpha=lead?low:low+.11*swing+.17*kick
   const foot=at(kn,S,-alpha)
   const stance=-2*T*sin(16*rad)
   if(!lead)foot[0]=mix(ankle(boot)[0]+stance,foot[0],ramp(t,release,.31))
   feet[s]=local(foot,s*hip)
   if(lead)plant('toe',s,[toe,0])
   else if(t<=release||t>=.77)plant('toe',s,add(foot,rotate([toe,A],boot)))
   if(t>=(lead?kneeTime:.59))plant('knee',s,[kn[0],0])

   const lock=lead?brace:second
   const start=body(lock).shoulder
   const dx=(lead?.36:-.07)*R
   const progress=ramp(t,lead?.185:.225,lock)
   const length=mix(.89*R,-start[1]-palmRadius,progress)
   const wrist=t>=lock?[start[0]+dx,-palmRadius]:
     add(shoulder,[mix((lead?-.14:.28)*R,dx,progress)+.20*R*sin(PI*progress),
        min(-shoulder[1]-palmRadius,length-.19*R*sin(PI*progress))])
   if(t>=lock)plant('palm',s,[wrist[0],0])
   hands[s]={at:local(wrist,s*span),pole:[s*.09,sin(angle),-cos(angle)],
     angle:mix(PI-.09,PI*.5,progress)-angle,kind:'open',twist:1.15,spread:.18,planted:progress>.78}
 }
 const impact=sin(PI*ramp(t,.52,.77)),surprise=ramp(t,.09,.33)
 const reaction=spring(max(0,t-brace),0,0,5,9,22)
 const recovery=ramp(t,.755,.985)
 const action={yaw:90,feet,hands,ankleRotation,gravityAngle:angle,fallTime:t,kneeOut:0,dynamic:true,noShadow:true,
   face:{tilt:-.34*ramp(t,.24,.537)+.54*reaction-.33*recovery,vertical:.51*surprise-.6*recovery,
    gaze:.6,open:.53*surprise*(1-ramp(t,.50,.74)),blink:ramp(t,.51,.562)*(1-ramp(t,.73,.86)),brow:5*surprise},
   follow:{cloth:.46*surprise-.28*ramp(t,.58,.88)+reaction,
    bag:-.22*surprise+.87*reaction,hem:.3*impact,hair:reaction}}
 // Position an actor drawn at its ordinary standing origin relative to
 // the floor. Rotate by angle and reflect local X by direction at this pivot.
 return {hip:point(center),angle:direction*angle,direction,action,plants,
   origin:[0,m.floor-P],radii:{toe,knee:kneeRadius,palm:palmRadius}}
}
