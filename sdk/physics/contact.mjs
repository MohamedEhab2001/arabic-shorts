// Fixed-orientation rigid prop against static axis-aligned boxes and a floor.
// SI units, +Y up. Positions are centres. Every seek starts from release and
// solves face crossings in continuous time, independent of the display rate.
const {abs,hypot,max,min,sqrt}=Math
const axes=[0,1,2],horizontal=[0,2],eps=1e-9
function scalar(x,name,low=-Infinity,high=Infinity){
 if(!Number.isFinite(x)||x<low||x>high)throw RangeError('Invalid '+name)
 return x
}
function vector(v,name){
 if(!Array.isArray(v)||v.length!==3)throw TypeError('Expected '+name+' xyz')
 return axes.map(i=>scalar(v[i],name))
}
const point=(p,v,a,t)=>p.map((x,i)=>x+t*(v[i]+.5*a[i]*t))
const speed=(v,a,t)=>v.map((x,i)=>x+a[i]*t)
// Root of p + vt + at²/2 = face arriving against the outward normal.
// The alternate expression avoids cancellation on short, fast crossings.
function crossing(p,v,a,face,sign){
 const d=face-p
 if(!a)return v*sign<0?d/v:Infinity
 const disc=v*v+2*a*d
 if(!(disc>0))return Infinity
 const u=-sign*sqrt(disc)
 return u*v>0?2*d/(u+v):(u-v)/a
}
function inside(x,v,a,lo,hi){
 if(x>lo+eps&&x<hi-eps)return true
 const dir=v||a
 return (abs(x-lo)<=eps&&dir>0)||(abs(x-hi)<=eps&&dir<0)
}

export function contactMotion({half,mass=1,release,gravity=9.81,restitution=.3,friction=.35,
 floor=0,boxes=[],settleSpeed=.035}={}){
 half=vector(half,'half extents')
 if(!half.every(n=>n>0)||!Array.isArray(boxes))throw RangeError('Invalid prop or boxes')
 scalar(mass,'mass',Number.MIN_VALUE)
 scalar(gravity,'gravity',0)
 scalar(restitution,'restitution',0,1)
 scalar(friction,'friction',0)
 scalar(settleSpeed,'settle speed',0)
 const ground=scalar(scalar(floor,'floor')+half[1],'floor contact')
 const ids=new Set(['floor'])
 // Expand each obstacle by the prop extents (Minkowski sum), then sweep
 // the centre as a point. Copy caller data for repeatable random access.
 const solids=boxes.map(({id,min:lo,max:hi})=>{
  if(typeof id!=='string'||!id.trim()||ids.has(id))throw TypeError('Expected unique box id')
  ids.add(id)
  lo=vector(lo,'box min');hi=vector(hi,'box max')
  if(axes.some(i=>lo[i]>=hi[i]))throw RangeError('Empty box')
  return {id,lo:lo.map((x,i)=>scalar(x-half[i],'box extent')),hi:hi.map((x,i)=>scalar(x+half[i],'box extent'))}
 }).sort((a,b)=>a.id<b.id?-1:1)
 const start=scalar(release?.time??0,'release time',0)
 const hand=release?.hand
 if(hand!==undefined&&typeof hand!=='function')throw TypeError('Expected hand(time)')
 const heldAt=t=>{
  const raw=hand(t)
  return {position:vector(raw?.position??raw,'hand position'),velocity:vector(raw?.velocity??[0,0,0],'hand velocity')}
 }
 const last=hand&&heldAt(start)
 const initial=vector(release?.position??last?.position,'release position')
 const launch=vector(release?.velocity??last?.velocity??[0,0,0],'release velocity')
 if(last&&initial.some((x,i)=>abs(x-last.position[i])>eps))throw RangeError('Discontinuous hand release')
 // Decimal scene coordinates can disagree by an ulp at a shared face.
 // Snap such releases to the surface before computing directed roots.
 if(initial[1]<ground-eps)throw RangeError('Release below floor')
 initial[1]=max(initial[1],ground)
 for(const b of solids)if(axes.every(i=>initial[i]>b.lo[i]&&initial[i]<b.hi[i])){
  const i=axes.find(j=>min(initial[j]-b.lo[j],b.hi[j]-initial[j])<=eps)
  if(i===undefined)throw RangeError('Release inside solid')
  initial[i]=initial[i]-b.lo[i]<b.hi[i]-initial[i]?b.lo[i]:b.hi[i]
 }
 function support(p,v){
  if(v[1]!==0)return null
  if(abs(p[1]-ground)<=eps)return {id:'floor',top:ground}
  for(const b of solids)if(abs(p[1]-b.hi[1])<=eps&&horizontal.every(i=>inside(p[i],v[i],0,b.lo[i],b.hi[i])))
   return {...b,top:b.hi[1]}
  return null
 }
 function sample(time){
  scalar(time,'sample time',0)
  const held=time<start,contacts=[]
  const from=held&&hand?heldAt(time):null
  let p=from?.position??initial.slice(),v=from?.velocity??(held?[0,0,0]:launch.slice())
  let elapsed=0,remaining=time-start,steps=0
  while(!held){
   if(++steps>16384)throw RangeError('Too many contact events in one seek')
   const base=support(p,v),tangent=hypot(v[0],v[2])
   if(base)p[1]=base.top
   if(base&&!tangent)break
   const drag=base?friction*gravity:0
   const a=base?[-drag*v[0]/tangent,0,-drag*v[2]/tangent]:[0,-gravity,0]
   const stop=drag?tangent/drag:Infinity
   let limit=min(remaining,stop),edge=null,hit=null
   // A sliding box is supported exactly until its footprint clears the lip.
   if(base?.lo)for(const i of horizontal)if(v[i]){
    const dir=Math.sign(v[i]),face=dir>0?base.hi[i]:base.lo[i]
    const t=crossing(p[i],v[i],a[i],face,-dir)
    if(t>=0&&t<=limit){limit=t;edge={i,face}}
   }
   function candidate(id,i,face,sign,box){
    const t=crossing(p[i],v[i],a[i],face,sign)
    if(!(t>=0&&t<=limit))return
    if(box){
     const q=point(p,v,a,t),w=speed(v,a,t)
     if(!axes.every(j=>j===i||inside(q[j],w[j],a[j],box.lo[j],box.hi[j])))return
    }
    if(hit&&hit.t===t)return
    limit=t;hit={id,i,sign,face,t}
   }
   if(!base)candidate('floor',1,ground,1)
   for(const box of solids)for(const i of [1,0,2]){
    candidate(box.id,i,box.lo[i],-1,box)
    candidate(box.id,i,box.hi[i],1,box)
   }
   p=point(p,v,a,limit);v=speed(v,a,limit)
   elapsed+=limit;remaining-=limit
   if(!hit){
    if(edge)p[edge.i]=edge.face
    if(limit===stop)v=[0,0,0]
    if(remaining<=0)break
    continue
   }
   const {id,i,sign,face}=hit
   p[i]=face
   const incoming=-sign*v[i],normal=axes.map(j=>j===i?sign:0)
   let rebound=incoming*restitution
   // Stop the geometric series of microscopic gravity-driven rebounds.
   // Never damp an ideal elastic impact or a free horizontal reflection.
   const resolution=sqrt(2*gravity*Number.EPSILON*max(1,abs(face)))
   if(i===1&&sign===1&&gravity&&restitution<1&&rebound<=max(settleSpeed,resolution))rebound=0
   const delta=incoming+rebound
   v[i]=0
   const slip=hypot(...v),brake=min(slip,friction*delta)
   if(slip)v=v.map(x=>x*(1-brake/slip))
   v[i]=sign*rebound
   contacts.push({time:start+elapsed,id,normal,position:p.slice(),speed:incoming,
    impulse:scalar(mass*delta,'normal impulse'),frictionImpulse:scalar(mass*brake,'friction impulse')})
  }
  const base=!held&&support(p,v)
  const energy=scalar(mass*(.5*hypot(...v)**2+gravity*(p[1]-floor)),'mechanical energy')
  return {time,position:p,velocity:v,held,released:!held,resting:!!base&&!hypot(...v),
   grounded:!!base,support:base?.id??null,contacts,energy}
 }
 return {sample}
}
