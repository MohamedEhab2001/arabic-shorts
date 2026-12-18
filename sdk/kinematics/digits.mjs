// Deterministic three-dimensional articulated hand. No character or prop IDs.
// All grip colliders are expressed in palm coordinates: X across the palm,
// -Y toward the fingertips, +Z toward the palm-facing object.
const {sin,cos,hypot,PI,min,max,abs}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s)
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const len=a=>hypot(...a)
const rad=d=>d*PI/180
export const DIGIT_NAMES=['index','middle','ring','little','thumb']
export const STANDARD_HAND=Object.freeze({width:19,palm:12,fingerRadius:2.35,thumbRadius:2.9,
 lengths:[[8,5.8,4.4],[8.8,6.3,4.6],[8.1,5.8,4.2],[6.5,4.7,3.5],[7,6.2,4.2]],scale:1})
const poseCurls={rest:[.20,.26,.33,.38,.23],open:[0,0,0,0,.07],chest:[.06,.10,.14,.18,.16],
 hold:[.66,.7,.72,.8,.67],pinch:[.77,.85,.85,.85,.78],knock:[.94,1,1,1,.85],
 point:[0,.85,.9,.94,.65],peace:[0,0,.94,.96,.70]}
const limits=[[0,rad(101)],[0,rad(115)],[0,rad(83)]]
const copy=o=>structuredClone(o)
export function handSpec(input={}){
 const m={...STANDARD_HAND,...input,lengths:copy(input.lengths||STANDARD_HAND.lengths)}
 if(![m.width,m.palm,m.fingerRadius,m.thumbRadius,m.scale].every(v=>Number.isFinite(v)&&v>0)||m.lengths.length!==5||m.lengths.some(d=>d.length!==3||d.some(v=>!Number.isFinite(v)||v<=0)))throw Error('hand measurements')
 return m
}
export function capsule(center=[0,-16,7],radius=4.3,length=26,axis=[1,0,0]){
 if(![center,axis].every(v=>v.length===3&&v.every(Number.isFinite))||!Number.isFinite(radius)||!Number.isFinite(length)||!(radius>0)||length<0||len(axis)<.01)throw Error('grip collider')
 const delta=mul(axis,length/(2*len(axis)))
 return {a:sub(center,delta),b:add(center,delta),radius}
}
export function surfaceDistance(p,o){
 const d=sub(o.b,o.a),v=sub(p,o.a),z=dot(d,d)
 return len(sub(p,add(o.a,mul(d,z?clamp(dot(v,d)/z,0,1):0))))-o.radius
}
// Minimum centerline distance (sampled at 1/16 intervals; continuous segment-capsule
// distance is also evaluated using convex ternary minimization).
function segmentGap(a,b,o,r){
 let lo=0,hi=1
 const delta=sub(b,a),f=t=>surfaceDistance(add(a,mul(delta,t)),o)-r
 for(let j=0;j<15;j++){const x=(2*lo+hi)/3,y=(lo+2*hi)/3;if(f(x)<f(y))hi=y;else lo=x}
 return min(f(0),f(1),f((lo+hi)/2))
}
function chain(spec,i,angles,spread=0,opposition=0){
 const thumb=i===4
 const base=thumb?[-spec.width*.43,-spec.palm*.40,0]:
 [spec.width*(-.36+i*.24),-spec.palm*(1-.045*abs(i-1)),0]
 const pts=[base]
 let flex=0
 for(let j=0;j<3;j++){
 flex+=angles[j]
 const l=spec.lengths[i][j]
 if(thumb){
 // Opposition sweeps the thumb inward across the palm; flexion remains independent.
 const yaw=-.99+opposition*(j===0?.85:j===1?1.18:1.42)
 pts.push(add(pts[j],[l*sin(yaw)*cos(flex),-l*cos(yaw)*cos(flex),l*sin(flex)]))
 }else{
 const yaw=spread*(i-1.5)*.24
 pts.push(add(pts[j],[l*sin(yaw)*cos(flex),-l*cos(yaw)*cos(flex),l*sin(flex)]))
 }
 }
 return pts
}
function assess(points,o,r){
 const gaps=points.slice(1).map((p,i)=>segmentGap(points[i],p,o,r))
 return {gaps,minGap:min(...gaps),tipGap:surfaceDistance(points.at(-1),o)-r}
}
const cache=new Map()
function solveDigit(spec,i,o){
 const r=i===4?spec.thumbRadius:spec.fingerRadius
 const score=(v,detail=false)=>{
 const p=chain(spec,i,v.slice(0,3),0,v[3]||0),a=assess(p,o,r)
 // All links must remain outside the cylinder. Favor a contacting distal pad
 // and a natural wrap, without forcing unreachable objects into the skeleton.
 const contact=a.gaps.slice(1).reduce((s,g)=>s+max(0,g)**2,0)
 const penalty=a.gaps.reduce((s,g)=>s+max(0,-g-.015)**2*220,0)
 const tipError=abs(a.tipGap)
 const cost=penalty+contact*.32+tipError**2*1.6+max(0,1.65-v[0]-v[1]-v[2])**2*1.4+v[2]**2*.03
 return detail?{points:p,angles:v.slice(0,3),opposition:v[3]||0,...a,cost}:cost
 }
 let best,bs=Infinity
 const bounds=[...limits,...(i===4?[[0,1.65]]:[])]
 for(const seed of [[.5,1.1,.7,.9],[1.1,.5,.4,1.4],[.2,1.5,1.1,.6],[.8,.8,1.1,1.15],[.14,.2,.2,.3]]){
 let v=seed.slice(0,bounds.length),s=score(v)
 for(const step of [.37,.16,.07,.025,.009,.003]){
 for(let it=0;it<8;it++){
 let improved=false
 for(let j=0;j<v.length;j++)for(const k of [-1,1]){
 const next=[...v];next[j]=clamp(v[j]+k*step,...bounds[j]);const z=score(next)
 if(z<s-1e-8){v=next;s=z;improved=true}
 }
 if(!improved)break
 }
 }
 if(s<bs){bs=s;best=v}
 }
 return score(best,true)
}
export function solveGrip(specInput,object){
 const spec=handSpec(specInput)
 if(!object||![object.a,object.b].every(p=>p?.length===3&&p.every(Number.isFinite))||!Number.isFinite(object.radius)||object.radius<=0)throw Error('grip object')
 const key=JSON.stringify([spec,object])
 if(cache.has(key))return copy(cache.get(key))
 const result=DIGIT_NAMES.map((name,i)=>({name,...solveDigit(spec,i,object)}))
 if(cache.size>=128)cache.delete(cache.keys().next().value)
 cache.set(key,result)
 return copy(result)
}
export function makeHand(side,kind='rest',angle=0,options={}){
 if(![-1,1].includes(side)||!Number.isFinite(angle))throw Error('wrist')
 const spec=handSpec(options.spec),c=poseCurls[kind]
 if(!c)throw Error('grasp')
 const close=clamp(options.close??1,0,1),twist=options.twist??0,spread=options.spread??(kind==='open'?1:.25)
 if(![close,twist,spread].every(Number.isFinite))throw Error('hand controls')
 const solved=options.object?solveGrip(spec,options.object):null
 const joints=DIGIT_NAMES.map((name,i)=>{
 const ctrl=options.digits?.[name]||{},v=clamp(ctrl.curl??c[i],0,1)
 const target=solved?.[i],neutral=target?[0,0,0]:[v*.88,v*1.24,v*.93]
 const goal=target?.angles||ctrl.angles||neutral
 if(goal.length!==3||!goal.every(Number.isFinite))throw Error('digit angles')
 const angles=goal.map((a,j)=>clamp((target?neutral[j]+(a-neutral[j])*close:a),...limits[j]))
 const opp=target?(.18+(target.opposition-.18)*close):clamp(ctrl.opposition??(kind==='pinch'?1.4:v*.9+.14),0,1.65)
 const points=chain(spec,i,angles,target?0:ctrl.spread??spread,opp)
 return {name,angles,opposition:opp,points,radius:i===4?spec.thumbRadius:spec.fingerRadius,...(options.object?assess(points,options.object,i===4?spec.thumbRadius:spec.fingerRadius):{})}
 })
 return {side,kind,angle,twist,spec,joints,digits:joints.map(d=>d.points),object:options.object,close}
}
// This maps every local joint AND the attached object through one transform.
export function projectHand(h,p){
 const [x,y,z]=p,c=cos(h.twist),s=sin(h.twist),a=cos(h.angle),b=sin(h.angle)
 const u=h.side*(x*c+z*s),v=y,w=z*c-x*s
 return [u*a-v*b,u*b+v*a,w].map(n=>n*h.spec.scale)
}
export function gripCenter(h){
 if(!h.object)throw Error('no object')
 return projectHand(h,mul(add(h.object.a,h.object.b),.5))
}
export function handBounds(h){
 const points=h.joints.flatMap(d=>d.points.map(p=>({p:projectHand(h,p),r:d.radius*h.spec.scale+1})))
 for(const p of [[-h.spec.width/2,2,0],[h.spec.width/2,2,0],[-h.spec.width/2,-h.spec.palm,0],[h.spec.width/2,-h.spec.palm,0]])points.push({p:projectHand(h,p),r:h.spec.scale})
 if(h.object)for(const p of [h.object.a,h.object.b])points.push({p:projectHand(h,p),r:h.object.radius*h.spec.scale+1})
 return [min(...points.map(v=>v.p[0]-v.r)),min(...points.map(v=>v.p[1]-v.r)),max(...points.map(v=>v.p[0]+v.r)),max(...points.map(v=>v.p[1]+v.r))]
}
export function validateContact(h,{penetration=.12,contact=1.5,required=3}={}){
 if(!h.object)throw Error('no object')
 const digits=h.joints.map(d=>({name:d.name,contact:d.tipGap<=contact&&d.tipGap>=-penetration,minGap:d.minGap,tipGap:d.tipGap}))
 return {digits,contactCount:digits.filter(d=>d.contact).length,
 passed:digits.every(d=>d.minGap>=-penetration)&&digits.filter(d=>d.contact).length>=required}
}
export function drawArticulatedHand(c,h,fill,edge,{objectPaint,debug=false}={}){
 const proj=p=>projectHand(h,p)
 const drawLine=(a,b,w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()}
 const nodes=[]
 const s=h.spec.scale,palm=h.spec.palm,w=h.spec.width
 const poly=[[-w*.34,2,0],[-w*.43,-palm*.14,0],[-w*.52,-palm*.52,0],[-w*.43,-palm*.96,0],[0,-palm*1.06,0],[w*.43,-palm*.99,0],[w*.51,-palm*.48,0],[w*.37,2,0]].map(proj)
 const curve=pts=>{
 c.beginPath();const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
 c.moveTo(...mid(pts.at(-1),pts[0]))
 for(let i=0;i<pts.length;i++){const a=pts[i],b=mid(a,pts[(i+1)%pts.length]);c.quadraticCurveTo(a[0],a[1],...b)}
 c.closePath()
 }
 nodes.push({z:poly.reduce((a,p)=>a+p[2],0)/poly.length,paint(){
 curve(poly);c.fillStyle=fill;c.fill();c.strokeStyle=edge;c.lineWidth=1.08*s;c.stroke()
 // Curved thenar contour, not a rigid polygonal wrist.
 if(abs(cos(h.twist))>.5){
 const a=proj([-w*.32,-palm*.34,.15]),b=proj([-w*.16,-palm*.46,.15]),d=proj([-w*.19,-palm*.77,.15])
 c.beginPath();c.moveTo(a[0],a[1]);c.quadraticCurveTo(b[0],b[1],d[0],d[1]);c.strokeStyle=edge;c.globalAlpha=.42;c.lineWidth=.55*s;c.stroke();c.globalAlpha=1
 }
 }})
 const objZ=h.object?(proj(h.object.a)[2]+proj(h.object.b)[2])/2:null
 for(const d of h.joints){
 const p=d.points.map(proj),groups=[]
 // Merge adjacent links on the same side of the object. Drawing the whole
 // contour then the fill removes artificial 'beads' at the joints.
 for(let j=0;j<3;j++){
 const a=p[j],b=p[j+1],r=d.radius*s*(1-.07*j),z=(a[2]+b[2])/2
 const plane=objZ==null?0:Math.sign(z-objZ)
 let g=groups.at(-1)
 if(!g||g.plane!==plane){g={plane,parts:[],z:0};groups.push(g)}
 g.parts.push({a,b,r});g.z+=z
 }
 for(const g of groups)nodes.push({z:g.z/g.parts.length,paint(){
 for(const q of g.parts)drawLine(q.a,q.b,q.r*2+1.05*s,edge)
 for(const q of g.parts)drawLine(q.a,q.b,q.r*2,fill)
 }})
 }
 if(h.object&&objectPaint){
 const a=proj(h.object.a),b=proj(h.object.b)
 nodes.push({z:(a[2]+b[2])/2,paint:()=>objectPaint(c,a,b,h.object.radius*s)})
 }
 nodes.sort((a,b)=>a.z-b.z).forEach(n=>n.paint())
 if(debug)for(const d of h.joints){const ps=d.points.map(proj);for(let i=1;i<ps.length;i++)drawLine(ps[i-1],ps[i],.46*s,'#237e83');for(const q of ps){c.fillStyle='#f8ab47';c.beginPath();c.arc(q[0],q[1],.67*s,0,2*PI);c.fill()}}
}
