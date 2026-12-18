// Affine patches on a bent strip. The two registered images share UVs, pivots,
// and the same joint rail even if their widths or resolutions are different.
import {limbMesh} from './limb.mjs'
import {bend} from './bend.mjs'
import {basis} from './skin.mjs'

const {abs,min,max,hypot}=Math

export function textureRows(chain,diameter,layer,image,distal,mirror,overlap,options) {
  const {a,b,turn}=basis(chain)
  // A fully foreshortened bone has no stable tangent. Retain the rigid path
  // in that case and when a limb is already straight.
  if (min(a,b)<.05 || abs(turn)<.001) return null
  const mesh=limbMesh(a,b,[diameter,diameter,diameter],{columns:2,step:max(a,b)/12})
  const {points}=bend(mesh,chain,options)
  const [px,py]=layer.pivot
  const sx=layer.width/image.width*(mirror?-1:1)
  const sy=((distal?b:a)+overlap*layer.width)/max(1,image.height-py)
  const start=(distal?a:0)-py*sy, end=start+image.height*sy
  const cuts=[start,...mesh.stations.filter(s=>s>start && s<end),end]
  let i=1
  return cuts.map(s=>{
    // Extrapolation permits a rounded cap above the pivot and past the cuff.
    while (i<mesh.stations.length-1 && mesh.stations[i]<s) i++
    const t=(s-mesh.stations[i-1])/(mesh.stations[i]-mesh.stations[i-1])
    const rail=mesh.rows[i].map((v,j)=>{
      const p=points[mesh.rows[i-1][j]], q=points[v]
      return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
    })
    const y=(s-start)/sy
    return [0,px,image.width].map(x=>{
      const off=(x-px)*sx, w=2*abs(off)/diameter
      const [cx,cy]=rail[1], [ex,ey]=rail[off<0?0:2]
      return {x,y,u:cx+w*(ex-cx),v:cy+w*(ey-cy)}
    })
  })
}

// a is the right angle of a UV triangle. Extend the clip by a fraction of a
// device pixel to cover antialiasing at patch boundaries. The source alpha
// still owns the silhouette and transparent holes.
function patch(c,images,a,b,d,pad) {
  const dx=b.x-a.x,dy=d.y-a.y
  if (abs(dx)<1e-7 || abs(dy)<1e-7) return
  const xx=(b.u-a.u)/dx, xy=(b.v-a.v)/dx, yx=(d.u-a.u)/dy, yy=(d.v-a.v)/dy
  if (abs(xx*yy-xy*yx)<1e-10) return
  const sign=Math.sign((b.u-a.u)*(d.v-a.v)-(b.v-a.v)*(d.u-a.u))
  c.save()
  c.beginPath()
  for (const [p,q] of [[a,b],[b,d],[d,a]]) {
    const u=q.u-p.u, v=q.v-p.v, k=sign*pad/max(1e-10,hypot(u,v))
    c.lineTo(p.u+v*k,p.v-u*k)
    c.lineTo(q.u+v*k,q.v-u*k)
  }
  c.closePath()
  c.clip()
  c.transform(xx,xy,yx,yy,a.u-xx*a.x-yx*a.y,a.v-xy*a.x-yy*a.y)
  for (const image of images) c.drawImage(image,0,0)
  c.restore()
}

export function paintTexture(c,images,rows) {
  const m=c.getTransform(), pad=min(3,0.85/max(.01,hypot(m.a,m.b),hypot(m.c,m.d)))
  for (let i=1;i<rows.length;i++) for (let j=1;j<=2;j++) {
    const a=rows[i-1][j-1], b=rows[i-1][j], d=rows[i][j-1], e=rows[i][j]
    patch(c,images,a,b,d,pad)
    patch(c,images,e,d,b,pad)
  }
}
