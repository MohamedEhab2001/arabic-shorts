import {makeHand,handBounds} from './digits.mjs'
import {orient} from './integrity.mjs'
import {ramp} from './dynamics.mjs'
export function strike(m,side,yaw,t,{plane,times,rest=65,wind=42,y=-18,depth=47}){
 const angle=Math.PI/2,kind='knock',twist=0
 const edge=handBounds(makeHand(side,kind,angle,{spec:m.hand,twist}))[2]
 const lift=ramp(t,times[0]-.67,times[0]-.19)*(1-ramp(t,times.at(-1)+.19,times.at(-1)+.65))
 const hit=Math.max(...times.map(a=>ramp(t,a-.15,a)*(1-ramp(t,a+.04,a+.23))))
 const x=rest*(1-lift)+(plane-edge-wind*(1-hit))*lift
 return {gap:plane-x-edge,hand:{at:orient(-yaw).rotate([x,125+(y-125)*lift,depth]),kind,angle,twist,pole:[side,1,-.2]}}
}
