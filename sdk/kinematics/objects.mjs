import {clearance} from './skeleton.mjs'
import {plus,sub,mul} from './integrity.mjs'
import {socket} from './interaction.mjs'
import {validateContact} from './digits.mjs'
export function contacts(hand,objects){
 const links=hand.joints.flatMap((d,i)=>d.points.slice(1).map((end,k)=>({i,k,a:d.points[k],b:end,r:d.radius*(1-k*.07)})))
 const hits=[]
 for(const [n,l] of links.entries()){
 for(const [i,obj] of objects.entries()){
 const gap=clearance(l.a,l.b,l.r,obj.a,obj.b,obj.radius)
 if(gap<-.12)hits.push({finger:l.i,link:l.k,object:i,gap})
 }
 for(const other of links.slice(n+1))if(other.i!==l.i){
 const gap=clearance(l.a,l.b,l.r,other.a,other.b,other.r)
 if(gap<-.15)hits.push({finger:l.i,link:l.k,other:other.i,gap})
 }}
 return hits
}
export function grasp(m,side,anchor,prop,opts={}){
 const {radius=3,length=24}=prop
 if(!(radius>0&&length>0))throw Error('dimensions')
 const h=socket(m,side,anchor,{...opts,radius})
 h.object.a[0]=-length/2;h.object.b[0]=length/2
 return h
}
export function projectile(a,b,duration,g=835){
 if(!(duration>0&&g>0))throw Error('flight')
 const acceleration=[0,g,0],v=mul(sub(sub(b,a),mul(acceleration,duration**2/2)),1/duration)
 return t=>plus(plus(a,mul(v,t)),mul(acceleration,t*t/2))
}
export function ownership(t,release,catchAt){
 return {source:t<=release,target:t>=catchAt,free:t>release&&t<catchAt}
}
export function slide(start,axis,distance,progress){return plus(start,mul(axis,distance*progress/Math.hypot(...axis)))}
export function verifyGrip(limb){
 const report=validateContact(limb.hand,{required:5})
 const collisions=contacts(limb.hand,[limb.hand.object])
 return {ok:report.passed&&!collisions.some(h=>h.object===0),collisions,report}
}
