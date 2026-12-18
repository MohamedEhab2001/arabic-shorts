import {basis,skin,weights,smooth} from './skin.mjs'
const {abs,cos,sin,tan,max,min}=Math

// A tangent arc replaces the collapsing blend near a hinge. Projected endpoints
// remain exact even when the wrist or ankle travels out of the drawing plane.
export function bend(mesh,pose,{blend=.35,roundness=1.45}={}) {
  if (!Number.isFinite(roundness) || roundness<1 || roundness>3) throw RangeError('Joint roundness')
  const frame=basis(pose), {joint,angle,turn,a,b}=frame
  const inf=weights(mesh,blend), points=skin(mesh,pose,inf)
  const angleSize=abs(turn), sign=Math.sign(turn)
  const strength=smooth((angleSize-.08)/.40)
  if (strength===0) return {points,frame}
  const slope=tan(angleSize/2)
  const reach=min((.68-.32*smooth((angleSize-2.05)/.53))*min(a,b),mesh.widths[1]*.5*roundness*slope)
  const radius=reach/slope
  const x=joint[0]-reach*cos(angle), y=joint[1]-reach*sin(angle)
  const cx=x-sign*radius*sin(angle), cy=y+sign*radius*cos(angle)
  // Corrective shape key. The outside of the joint retains the mass lost
  // when an arc replaces two straight tangent segments. Fade to zero at anchors.
  const loss=max(0,2*reach-radius*angleSize)
  const correction=min(1.22,loss*(3.6+1.15*smooth((angleSize-2.1)/.54))/(a+b))
  for (let i=0;i<mesh.vertices.length;i++) {
    const [offset,v]=mesh.vertices[i], [wa,wb]=inf[i]
    const dist=(v-mesh.a)*(v<mesh.a?a/mesh.a:b/mesh.b)
    const outer=offset*sign>=0
    const tail=smooth(1-abs(dist)/(dist<0?a:b))
    const bump=correction*(.85*tail+.15*4*wa*wb)
    // Prevent the inner rail from folding through the centre of curvature.
    const guard=smooth((abs(dist)-reach)/(.16*min(a,b)))
    const inner=min(1,radius*.93/max(.01,mesh.widths[v<mesh.a?0:2]/2,mesh.widths[1]/2))
    const r=offset*(outer?1+bump:inner+(1-inner)*guard)
    let u,z
    if (abs(dist)<reach) {
      const t=angle+turn*(.5+.5*dist/reach)
      const cross=sign*radius+r
      u=cx+cross*sin(t)
      z=cy-cross*cos(t)
    } else {
      const t=angle+(dist>0?turn:0)
      u=joint[0]+dist*cos(t)+r*sin(t)
      z=joint[1]+dist*sin(t)-r*cos(t)
    }
    const point=points[i]
    point[0]+=strength*(u-point[0])
    point[1]+=strength*(z-point[1])
  }
  return {points,frame}
}
