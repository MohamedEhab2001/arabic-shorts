import {bake} from './follow.mjs'
const {min,max,cos,sin,PI}=Math
export const ramp=(x,a=0,b=1)=>{const q=min(1,max(0,(x-a)/(b-a)));return q*q*(3-2*q)}
// Bind the contacting chain to the near surface. Other limbs keep normal sorting.
export function contactLayers(nodes,bindings={}){
 for(const [s,binding] of Object.entries(bindings)){
 const plane=binding?.depth??binding
 if(!Number.isFinite(plane))throw Error('surface depth')
 for(const n of nodes)if(n.side===+s){
 const order={sleeve:1,forearm:2,accessory:3,hand:4}[n.slot]
 if(binding?.wrap&&['sleeve','forearm'].includes(n.slot)){
 n.z=Math.min(n.z,plane-(n.slot==='sleeve'?2:1));continue
 }
 if(order&&(n.slot!=='accessory'||n.gear.anchor==='wrist'))n.z=Math.max(n.z,plane+order)
 }}
 return nodes.sort((a,b)=>a.z-b.z)
}
// Prescribed camera-space root trajectory, normalized to total leg length.
export function sprint(m,{stop=2.1,brake=.56,turn=3.08,duration=1.14,period=m.locomotion?.run?.period??.70}={}){
 const L=m.thigh+m.shin
 const speed=L*(m.locomotion?.run?.strideRatio??.79)/(period*(m.locomotion?.run?.support??.36))
 const sample=t=>{
 const b=min(1,max(0,(t-stop)/brake)),a=ramp(t,turn,turn+duration),v=1-ramp(b)
 const clock=min(t,stop)+brake*(b-b**3+.5*b**4)
 return {clock,v,a,b,distance:clock*speed,yaw:90-180*a}
 }
 const spring=bake(m.springs??{
 cloth:{frequency:1.85,damping:.48,gain:1,limit:1.1},bag:{frequency:2.15,damping:.4,gain:-.35,limit:.49},
 hair:{frequency:4.5,damping:.51,gain:.065,limit:.09},hem:{frequency:2.9,damping:.49,gain:1,limit:1.18},jewel:{frequency:3,damping:.43,gain:.23,limit:.35}
 },t=>{
 const {clock,v,a,b}=sample(t)
 return v*(.72+.23*sin(4*PI*clock/period))-1.36*4*b*(1-b)+.91*sin(2*PI*a)
 },turn+duration+3)
 return t=>{
 const {clock,v,a,b,distance,yaw}=sample(t),f=spring(t),plant=sin(PI*b)**2
 return {distance,yaw,time:clock,move:'run',drive:v,turnPhase:a,follow:f,look:yaw-26*sin(PI*a),
 lean:L*(.13*v+.15*plant-.07*sin(2*PI*a)),drop:L*(.026*(1-v)+.17*plant+.075*sin(PI*a)),kneeOut:.08+.24*(1-v),dynamic:true}
 }
}
export function brace(m,ratio,offset,up){
 const q=ramp(ratio,0,.8),L=m.thigh+m.shin
 const stance=m.hip+L*.118,shift=-ratio*offset/(1+ratio)
 const torsoX=-Math.sign(offset||1)*q*L*.105
 const residual=shift+(ratio*offset+.45*torsoX)/(1+ratio)
 if(Math.abs(residual)>stance-4)throw Error('balance')
 return {stance,shift,torsoX,lean:-q*L*.14,kneeOut:.17+q*.44,drop:L*(.031+q*(.19+.12*(1-up))),load:q,residual,dynamic:true}
}
