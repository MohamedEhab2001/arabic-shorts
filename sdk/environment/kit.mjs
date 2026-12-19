// A builder is trusted code. Its output is data only, in metres with Y up.
const hex=/^#[0-9a-f]{6}$/i
const triple=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const positive=(...ns)=>ns.every(n=>Number.isFinite(n)&&n>0)
const require=(ok,msg)=>{if(!ok)throw RangeError(msg)}
const v=(x,y,z)=>[x,y,z]
const round=n=>{require(Number.isFinite(n),"Invalid vertex");return Math.round(n*1e6)/1e6||0}
export const camera={from:[0,1.58,6.5],to:[0,1.36,-1.2],fov:34}
export function checkCamera(view){
 require(triple(view.from)&&triple(view.to)&&view.fov>=5&&view.fov<=140&&Number.isFinite(view.fov)
   &&Math.hypot(view.from[0]-view.to[0],view.from[2]-view.to[2])>1e-5,'Invalid camera')
 return view
}
export function buildScene(T,build,{seed=1,view=camera,look='morning'}={}){
 require(Number.isSafeInteger(seed)&&seed>=0&&seed<=4294967295,'Invalid seed')
 let state=seed
 const rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const meshes=[],solids=[],lights=[],ids=new Set(['floor'])
 const detail=n=>{require(Number.isInteger(n)&&n>=3&&n<=128,'Invalid tessellation');return n}
 const xyz=a=>new T.Vector3(...a)
 function push(geo,at,color,o={},align){
   const {rot=[0,0,0],metal=0,rough=.84,glow=0,group='architecture'}=o
   require(triple(at)&&triple(rot)&&hex.test(color)&&[metal,rough,glow].every(Number.isFinite)
     &&Math.min(metal,rough,glow)>=0&&Math.max(metal,rough)<=1&&typeof group==='string','Invalid transform or surface')
   if(align)geo.applyQuaternion(align)
   geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)))
   geo.translate(...at)
   const {position,normal}=geo.attributes
   const indices=geo.index?Array.from(geo.index.array):Array.from({length:position.count},(_,j)=>j)
   meshes.push({positions:Array.from(position.array,round),normals:Array.from(normal.array,round),indices,color,glow,metal,rough,group})
   geo.dispose()
 }
 function box(x,y,z,w,h,d,c,o){
   require(positive(w,h,d),'Invalid box')
   push(new T.BoxGeometry(w,h,d),v(x,y,z),c,o)
 }
 function cyl(x,y,z,a,b,h,c,n=24,o){
   require(positive(h,a+b)&&a>=0&&b>=0,'Invalid cylinder')
   push(new T.CylinderGeometry(a,b,h,detail(n)),v(x,y,z),c,o)
 }
 function ball(x,y,z,a,b,d,c,o){
   require(positive(a,b,d),'Invalid ellipsoid')
   push(new T.SphereGeometry(1,14,9).scale(a,b,d),v(x,y,z),c,o)
 }
 function rod(a,b,r,c,n=10,o){
   require(triple(a)&&triple(b)&&positive(r),'Invalid beam')
   const direction=xyz(b).sub(xyz(a)),length=direction.length()
   require(length>0,'Zero-length beam')
   const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize())
   push(new T.CylinderGeometry(r,r,length,detail(n)),a.map((x,i)=>(x+b[i])/2),c,o,q)
 }
 function lathe(x,y,z,profile,c,n=24,o){
   require(profile.length>=2&&profile.every(p=>p.length===2&&p.every(Number.isFinite)&&p[0]>=0),'Invalid radial profile')
   push(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),detail(n)),v(x,y,z),c,o)
 }
 function mesh(points,faces,c,o){
   require(points.every(triple)&&faces.length&&faces.every(f=>f.length===3&&f.every(i=>Number.isInteger(i)&&i>=0&&i<points.length)),'Invalid faces')
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
   geo.setIndex(faces.flat());geo.computeVertexNormals()
   push(geo,[0,0,0],c,o)
 }
 function solid(id,min,max){
   require(typeof id==='string'&&id.trim()&&!ids.has(id)&&triple(min)&&triple(max)&&min.every((x,i)=>x<max[i]),'Invalid solid '+id)
   ids.add(id);solids.push({id,min:[...min],max:[...max]})
 }
 function light(x,y,z,color,power,range){
   require(triple([x,y,z])&&positive(power,range)&&hex.test(color),'Invalid light')
   lights.push({at:[x,y,z],color,power,range})
 }
 function scatter(count,{x,z,spacing=0},make){
   require(Number.isInteger(count)&&count>=0&&count<=10000&&[x,z].every(a=>a.length===2&&a.every(Number.isFinite)&&a[1]>=a[0])
     &&Number.isFinite(spacing)&&spacing>=0,'Invalid scattering area')
   const points=[]
   for(let i=0;points.length<count&&i<count*120;i++){
     const u=x[0]+rng()*(x[1]-x[0]),v=z[0]+rng()*(z[1]-z[0])
     if(points.every(([a,b])=>(a-u)**2+(b-v)**2>=spacing**2)){
       make(u,v,points.length);points.push([u,v])
     }
   }
   require(points.length===count,'Insufficient space for scattering')
 }
 build({box,cyl,ball,rod,mesh,lathe,rng,solid,light,scatter})
 require(meshes.length>0,'Empty scene')
 return {version:1,seed,look,camera:structuredClone(checkCamera(view)),meshes,solids,lights}
}
