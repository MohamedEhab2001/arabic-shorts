import {traceAlpha} from './trace.mjs'
import {limbMesh} from './limb.mjs'
import {weights} from './skin.mjs'

function depthRatio(r) {
  if (!Number.isFinite(r)||r<.15||r>.25) throw RangeError('Proxy depth must be 15–25% of width')
}
const unit=(x,y,z)=>{
  const d=Math.hypot(x,y,z)||1
  return [x/d,y/d,z/d]
}
export function limbProxy(a,b,widths,{depth=.2,blend=.35}={}) {
  depthRatio(depth)
  const mesh=limbMesh(a,b,widths)
  const vertices=[],normals=[]
  for (const row of mesh.rows) {
    const radius=mesh.vertices[row.at(-1)][0]
    for (const id of row) {
      const [x,y]=mesh.vertices[id], f=x/radius
      const height=Math.sqrt(Math.max(0,1-f*f))
      vertices.push([x,y,2*depth*radius*height])
      normals.push(unit(f*depth*2,0,height))
    }
  }
  return {vertices,triangles:mesh.triangles,normals,weights:weights(mesh,blend)}
}

// Two chamfer passes approximate distance to the transparent boundary. The
// exterior padding also supports opaque artwork flush against the source edge.
export function alphaProxy(mask,w,h,depth=.2) {
  depthRatio(depth)
  if (mask.length!==w*h) throw RangeError("Single-channel alpha required")
  const mesh=traceAlpha(mask,w,h)
  const k=w+2, field=new Float32Array(k*(h+2))
  let radius=0
  for(let y=1;y<=h;y++)for(let x=1;x<=w;x++) {
    const i=y*k+x
    if (mask[(y-1)*w+x-1]>=128) field[i]=Math.min(
      1+Math.min(field[i-1],field[i-k]),Math.SQRT2+Math.min(field[i-k-1],field[i-k+1]))
  }
  for(let y=h;y>0;y--)for(let x=w;x>0;x--) {
    const i=y*k+x
    field[i]=Math.min(field[i],1+Math.min(field[i+1],field[i+k]),
      Math.SQRT2+Math.min(field[i+k-1],field[i+k+1]))
    radius=Math.max(radius,field[i])
  }
  const peak=2*radius*depth
  for(let i=0;i<field.length;i++)field[i]=peak*Math.sqrt(1-(1-field[i]/radius)**2)
  const normal=i=>unit(field[i-1]-field[i+1],field[i-k]-field[i+k],2)
  const pixels=new Uint8Array(w*h*4)
  for(let y=1;y<=h;y++)for(let x=1;x<=w;x++) {
    const i=y*k+x
    if (!field[i]) continue
    const j=((y-1)*w+x-1)*4, v=normal(i)
    for(let n=0;n<3;n++) pixels[j+n]=Math.round((v[n]+1)*127.5)
    pixels[j+3]=255
  }
  const vertices=[], normals=[]
  for(const [x,y] of mesh.vertices){
    const top=Math.ceil(y)*k, bottom=(Math.floor(y)+1)*k
    const left=Math.ceil(x), right=Math.floor(x)+1
    const cells=[top+left,top+right,bottom+left,bottom+right]
    vertices.push([x,y,Math.min(...cells.map(i=>field[i]))])
    normals.push(normal(cells.find(i=>field[i]>0)))
  }
  return {vertices,triangles:mesh.triangles,normals,pixels,peak}
}
