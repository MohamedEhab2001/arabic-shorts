// Effort follows the support change. Frequencies scale with leg length like
// a pendulum, while the authored beat remains on the original clock.
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
export function weightResponse(model,{kind,time,duration,load=0,impact,beat,gravity=9.81}){
 const L=model.thigh+model.shin
 if(![L,time,duration,load,gravity,impact??0,beat??0].every(Number.isFinite)||duration<=0||L<=0||gravity<=0)
   throw RangeError('Invalid weight cue')
 const scale=Math.sqrt((L/229)*(9.81/gravity))
 const lift=kind==='lift',brake=kind==='brake'
 const amount=brake?1:lift?clamp(load):0
 const contact=impact??beat??(lift?.23*duration:0)
 const t=(time-contact)/scale
 const hold=lift?ease((t+.16)/.38)*ease((duration-time)/(.26*duration)):0
 const compression=amount*(brake?Math.exp(-(((t-.18)/.135)**2))*ease(t/.08):
     Math.exp(-(((t-.04)/.22)**2))*ease((t+.3)/.24))*ease((duration-time)/(.26*duration))
 const recoil=t>0?amount*Math.sin(13*t)*Math.exp(-5.3*t)*ease((duration-time)/(.26*duration)):0
 return {compression,recoil,effort:hold*amount}
}
