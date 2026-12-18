import {solve,orient,sub,plus,mul,distance} from './integrity.mjs'
const {sin,cos,PI,min,max,hypot}=Math
export const clamp=(x,a,b)=>min(b,max(a,x))
const rad=d=>d*PI/180
export function chain(root,L,F,{goal,pole=[0,0,1],bend=0,pitch=0,abduct=0,limit=145}){
 if(goal)return solve(root,goal,pole,L,F,limit)
 const a=rad(clamp(abduct,-100,100)),p=rad(clamp(pitch,-125,155)),b=rad(clamp(bend,0,limit))
 const v=r=>[sin(a)*cos(r),cos(a)*cos(r),sin(r)]
 const joint=plus(root,mul(v(p),L))
 return {root,joint,tip:plus(joint,mul(v(p+b),F)),error:0}
}
export function skeleton(m,o={}){
 const {yaw=0,spine=0,roll=0,twist=0,neck=0,pelvisYaw=0}=o
 const height=m.pelvisY??146,hips=[0,height,0]
 const base=orient(yaw),upper=orient(yaw+clamp(twist,-45,45)),pelvis=orient(yaw+clamp(pelvisYaw,-30,30))
 const a=rad(clamp(spine,-34,57)),b=rad(clamp(roll,-28,28))
 const rise=(n,r)=>upper.rotate([n*sin(b)*cos(r),-n*cos(b)*cos(r),n*sin(r)])
 const lumbar=plus(hips,rise(height*.46,a*.7)),chest=plus(lumbar,rise(height*.54,a))
 const head=plus(chest,rise(m.neckLength??42,a+rad(clamp(neck,-34,34))))
 const arms={},legs={}
 for(const s of [-1,1]){
 const shoulder=plus(chest,upper.rotate([s*m.span*cos(b),s*m.span*sin(b)+(o.shrug?.[s]??0),0]))
 const hip=plus(hips,pelvis.rotate([s*m.hip,0,0]))
 const arm=o.arms?.[s]??{},leg=o.legs?.[s]??{}
 arms[s]=chain(shoulder,m.arm,m.fore,{...arm,limit:150})
 legs[s]=chain(hip,m.thigh,m.shin,{...leg,limit:142})
 }
 return {hips,lumbar,chest,head,arms,legs,base}
}
export function planted(world,origin,yaw,scale){
 if(!(scale>0))throw Error('scale')
 return orient(-yaw).rotate(mul(sub(world,origin),1/scale))
}
// Capsule clearance for segment pairs, including zero-length segments.
export function clearance(a,b,r,c,d,s){
 const u=sub(b,a),v=sub(d,c),w=sub(a,c),dot=(x,y)=>x.reduce((n,h,i)=>n+h*y[i],0)
 const A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),den=A*C-B*B
 let t=den>1e-9?clamp((B*E-C*D)/den,0,1):0
 const h=C?clamp((B*t+E)/C,0,1):0
 t=A?clamp((B*h-D)/A,0,1):0
 return distance(plus(a,mul(u,t)),plus(c,mul(v,h)))-r-s
}
export function avoidTorso(root,goal,pole,L,F,axis,radius,side){
 let best,score=-Infinity
 for(const p of [pole,[side,.4,-1],[side,0,.4],[side,1,0]]){
 const arm=chain(root,L,F,{goal,pole:p,limit:150})
 const gap=clearance(arm.joint,arm.tip,8,...axis,radius)
 if(gap>score){best={...arm,gap};score=gap}
 if(gap>=0)break
 }
 return best
}
