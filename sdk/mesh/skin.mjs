const {hypot,atan2,sin,cos,min,max}=Math
export const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function weights(mesh,blend=.35) {
  if (!(blend>0 && blend<=1)) throw RangeError('Joint blend')
  const radius=blend*min(mesh.a,mesh.b)
  return mesh.vertices.map(([,s])=>{
    const w=smooth(.5+(s-mesh.a)/(2*radius))
    return [1-w,w]
  })
}
export function basis({root,joint,tip}) {
  if (![root,joint,tip].every(p=>p?.length>=2 && p.every(Number.isFinite)))
    throw RangeError('Invalid pose')
  const x=joint[0]-root[0], y=joint[1]-root[1]
  const u=tip[0]-joint[0], v=tip[1]-joint[1]
  const a=hypot(x,y),b=hypot(u,v)
  const angle=a>1e-7?atan2(y,x):atan2(v,u)
  const turn=min(a,b)<1e-7?0:atan2(x*v-y*u,x*u+y*v)
  return {joint,root,tip,a,b,angle,turn}
}
// Blend in joint coordinates. The projected lengths include foreshortening.
export function skin(mesh,pose,influences=weights(mesh)) {
  const {joint:[x,y],a,b,angle,turn}=basis(pose)
  const arms=[angle,angle+turn].map((t,i)=>[cos(t),sin(t),i?b/mesh.b:a/mesh.a])
  return mesh.vertices.map(([r,u],i)=>{
    const [wa,wb]=influences[i], [c,s,k]=arms[0], [d,t,h]=arms[1]
    const v=u-mesh.a
    return [x+wa*(v*k*c+s*r)+wb*(v*h*d+t*r),y+wa*(v*k*s-c*r)+wb*(v*h*t-d*r)]
  })
}
