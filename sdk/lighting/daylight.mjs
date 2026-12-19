// Shared by the vector actor renderer and procedural sets. Coordinates here
// are X right, Y up, Z toward the camera. Color channels are sRGB [0,1].
import presets from './daylight.json' with {type:'json'}
export const periods=Object.freeze(Object.keys(presets))
const clamp=x=>Math.max(0,Math.min(1,x))
export function daylight(name,options={}){
 if(!Object.hasOwn(presets,name))throw RangeError('Unknown lighting preset')
 const p={...structuredClone(presets[name]),...options}
 for(const k of ['color','shadow','bounceColor','rimColor','sky','horizon'])
   if(!Array.isArray(p[k])||p[k].length!==3||p[k].some(x=>!Number.isFinite(x)||x<0||x>1))
     throw RangeError('Invalid light color '+k)
 for(const k of ['azimuth','elevation','key','fill','rim','softness','bounce','haze','sunAngle','sunEnergy'])
   if(!Number.isFinite(p[k])||(k!=='azimuth'&&p[k]<0))throw RangeError('Invalid '+k)
 if(p.elevation>90||p.sunAngle>180||p.haze>1)throw RangeError('Invalid sky')
 return p
}
export function sunVector(p){
 const a=p.azimuth*Math.PI/180,b=p.elevation*Math.PI/180
 return [Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)]
}
// Continuous shadow field for an arbitrary receiver plane. Intersect the
// light ray with finite solids so an overhead beam does not shadow its top.
export function sunlight(p,boxes,{bias=.0001,soft=true}={}){
 if(!(Number.isFinite(bias)&&bias>=0))throw Error('Invalid bias')
 const shapes=boxes.map(({min,max})=>{
   if(![min,max].every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))||
      min.some((v,i)=>v>=max[i]))throw Error('Invalid light blocker')
   return [min.slice(),max.slice()]
 })
 const sun=sunVector(p)
 const rad=soft?Math.tan(p.sunAngle*Math.PI/360):0
 const rays=rad?[[0,0,0],[rad,0,0],[-rad,0,0],[0,rad,-rad],[0,-rad,rad]].map(a=>a.map((v,i)=>v+sun[i])):[sun]
 function blocked(point,d){
  for(const [lo,hi] of shapes){
   let t0=bias,t1=Infinity
   for(let i=0;i<3;i++){
     if(Math.abs(d[i])<1e-9){
       if(point[i]<=lo[i]||point[i]>=hi[i]){t1=-1;break}
     }else{
       const a=(lo[i]-point[i])/d[i],b=(hi[i]-point[i])/d[i]
       t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b))
       if(t0>=t1)break
     }
   }
   if(t1>t0)return true
  }
  return false
 }
 return point=>{
   let count=0
   for(const ray of rays)if(!blocked(point,ray))count++
   return count/rays.length
 }
}
// One tonal response for neutral or painted surfaces and the actor mesh.
// facing is a dot product with the world light. pass is the unblocked fraction.
export function gains(p,facing,pass=1){
 const f=clamp(.5+(facing-(p.threshold??.22))/(2*Math.max(.001,p.softness)))
 const lit=clamp(pass)*f*f*(3-2*f)
 const direct=p.key*lit*(.69+.31*clamp(facing))
 return p.shadow.map((s,i)=>p.fill*(1+(s-1)*(p.saturation??1)*(1-.66*lit))+.66*direct*p.color[i])
}
// Tonal transfer for existing albedo plates. Geometric renderers use gains
// per surface instead. Zero alpha and the shape of existing art are preserved.
export function shadePlate(image,p,receiver){
 const {width,height,data}=image
 if(data.length!==width*height*4)throw RangeError('Image size')
 const table=Array.from({length:257},(_,k)=>gains(p,sunVector(p)[2],k/256))
 for(let j=0;j<width*height;j++){
   if(!data[4*j+3])continue
   const t=receiver?receiver(j%width+.5,Math.floor(j/width)+.5):1
   const q=table[Math.round(256*clamp(t))]
   for(let c=0;c<3;c++){
     const v=data[4*j+c]*q[c]
     data[4*j+c]=v<210?v:210+45*(v-210)/(v-165)
   }
 }
 return image
}
