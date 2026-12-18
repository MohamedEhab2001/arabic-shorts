// Contours and fold cues use the same posed surface. Preserve the two depth
// passes for an arm passing behind a prop and reappearing at the wrist.
import {limbMesh} from './limb.mjs'
import {bend} from './bend.mjs'
import {smooth} from './skin.mjs'
const {max,min,abs,hypot,sign}=Math
const cache=new WeakMap()
export function surface(chain,a,b,widths,options={}) {
  const mesh=limbMesh(a,b,widths)
  const {points,frame}=bend(mesh,chain,options)
  const n=mesh.rows.length-1,j=mesh.joint
  // u spans two bones, v runs from left (-1) to right (+1).
  function at(u,v=0) {
    const r=max(0,min(n,u<=1?j*u:j+(n-j)*(u-1)))
    const i=min(n-1,Math.floor(r)),t=r-i
    const row=k=>{
      const ids=mesh.rows[k],mid=points[ids[mesh.columns/2]]
      const p=points[v<0?ids[0]:ids.at(-1)]
      return [mid[0]+(p[0]-mid[0])*abs(v),mid[1]+(p[1]-mid[1])*abs(v)]
    }
    const p=row(i),q=row(i+1)
    return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
  }
  return {at,mesh,points,frame}
}
function tube(c,s,from,to,left,right,fill,edge,weight,start=false,end=false) {
  const count=max(3,Math.ceil(18*(to-from)))
  const rail=(i,fn)=>{
    const u=from+(to-from)*i/count
    return s.at(u,typeof fn==='function'?fn(u):fn)
  }
  const cap=(u,extend)=>{
    const a=s.at(u),b=s.at(u+extend*.02),p=rail(u===from?0:count,left)
    const d=hypot(a[0]-p[0],a[1]-p[1]),k=1.24*d/max(.01,hypot(a[0]-b[0],a[1]-b[1]))
    return [a[0]+(a[0]-b[0])*k,a[1]+(a[1]-b[1])*k]
  }
  c.lineCap='round'; c.lineJoin='round'
  c.beginPath()
  c.moveTo(...rail(0,left))
  for(let i=1;i<=count;i++) c.lineTo(...rail(i,left))
  if(end)c.quadraticCurveTo(...cap(to,-1),...rail(count,right))
  else c.lineTo(...rail(count,right))
  for(let i=count-1;i>=0;i--) c.lineTo(...rail(i,right))
  if(start)c.quadraticCurveTo(...cap(from,1),...rail(0,left))
  else c.closePath()
  c.fillStyle=fill;c.fill()
  if(!edge)return
  c.strokeStyle=edge;c.lineWidth=weight
  // Leave the transverse cut open under the adjacent depth pass.
  if(!end||!start) {
    c.beginPath();c.moveTo(...rail(0,left))
    for(let i=1;i<=count;i++)c.lineTo(...rail(i,left))
    if(end)c.quadraticCurveTo(...cap(to,-1),...rail(count,right))
    else c.moveTo(...rail(count,right))
    for(let i=count-1;i>=0;i--)c.lineTo(...rail(i,right))
    if(start)c.quadraticCurveTo(...cap(from,1),...rail(0,left))
  }
  c.stroke()
}
function stroke(c,a,b,d,color,w) {
  c.beginPath();c.moveTo(...a);c.quadraticCurveTo(...b,...d)
  c.lineCap='round';c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
function seam(c,s,u,from,to,col,w,arc=.03) {
  stroke(c,s.at(u,from),s.at(u+arc,(from+to)*.5),s.at(u,to),col,w)
}
function folds(c,s,u,direction,amount,size,contrast) {
  if(amount<.03)return
  const side=direction||1
  c.save()
  c.globalAlpha*=amount
  for(let i=0;i<2;i++){
    const v=u+i*.058,start=side*(i?.88:1),width=i?.38:.68
    stroke(c,s.at(v,start),s.at(v-.028,side*.42),s.at(v+.046,side*(.5-width)),contrast,1.85*size)
    stroke(c,s.at(v+.019,start),s.at(v-.004,side*.46),s.at(v+.057,side*(.61-width)),'#fff4ca99',1.22*size)
  }
  c.restore()
}
export function paintLimb(c,m,p,item,slot,style={}) {
  const part=p.limbs.find(l=>l.side===item.side),leg=slot==='leg'
  const chain=leg?part.leg:part.arm
  const unit=style.unit??m.span/50
  const {skin='#edb182',edge='#89563e',trim='#147470',garment='#373853'}={...m.palette,...style}
  const widths=(leg?style.leg:style.arm)??(leg?[32,23,19]:[24,19,15]).map(x=>x*unit)
  let s=cache.get(chain)
  if(!s){
    s=surface(chain,leg?m.thigh:m.arm,leg?m.shin:m.fore,widths,style)
    cache.set(chain,s)
  }
  const {frame:{turn,a,b}}=s
  const amount=smooth(abs(turn)/2.05),inner=-sign(turn)
  const o=unit*1.75
  if(leg){
    tube(c,s,0,2,-1,1,garment,garment,o,true,true)
    tube(c,s,.01,1.97,-.65,.28,'#ffdcc112')
    tube(c,s,.01,1.97,-.33,.08,'#ffedc00e')
    tube(c,s,.03,1.96,.52,.97,'#160c2136')
    tube(c,s,.08,1.83,-.82,-.53,'#fff1cc26')
    if(min(a,b)>12)folds(c,s,.9,inner,amount,unit,'#673c453d')
    if(style.gaiter && b>24){
      tube(c,s,1.6,1.99,-1.06,1.06,style.gaiter,edge,1.8*unit)
      seam(c,s,1.6,-1.06,1.06,edge,1.9*unit)
      for(let i=0;i<3;i++)seam(c,s,1.68+.09*i,-1,1,'#a36441',1.5*unit,.044*(-1)**i)
    }
    return
  }
  if(slot==='forearm'){
    tube(c,s,.976,2,-1,1,skin,edge,1.55*unit,false,false)
    tube(c,s,1.04,1.96,.54,.97,'#68232026')
    tube(c,s,1.11,1.72,-.77,-.54,'#fff6c957')
    if(b>15 && amount>.1)folds(c,s,1.03,inner,amount*.78,unit*.78,edge)
    return
  }
  tube(c,s,0,1.024,-1,1,skin,edge,1.9*unit,true,false)
  if(style.sleeve===0) {
    seam(c,s,.24,-1,1,edge,9*unit)
    seam(c,s,.24,-1,1,style.cuff??'#efb552',7*unit)
    return
  }
  // Let a rolled sleeve retreat up the upper arm at acute bends. Keep its
  // cuff transversely straight even as the underlying skin rounds the hinge.
  const end=(style.sleeve??.87)-.10*amount
  const width=(style.sleeveWidth??34*unit)/widths[0]
  const radius=u=>width*(1+.12*u+.045*amount*smooth((u-.26)*7)*Math.sin(28*u))
  const along=(u,v=0)=>{
    const x=a*u,r=widths[0]*.5*v
    const dx=Math.cos(s.frame.angle),dy=Math.sin(s.frame.angle)
    return [chain.root[0]+x*dx+r*dy,chain.root[1]+x*dy-r*dx]
  }
  const cloth={at:(u,v)=>along(u,v)}
  const left=u=>-radius(u),cuff=max(.02,end-.144)
  const shade=k=>'#'+[1,3,5].map(i=>min(255,Math.round(parseInt(trim.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('')
  const selvedge=shade(.77),binding=style.cuff??'#ffdf99'
  let textile=trim
  if (c.createLinearGradient) {
    const g=c.createLinearGradient(...along(.36,-width),...along(.36,width))
    if (g) {
      g.addColorStop(0,style.trimShadow??shade(.76))
      g.addColorStop(.42,style.trimLight??shade(1.23))
      g.addColorStop(1,trim);textile=g
    }
  }
  tube(c,cloth,0,end,left,radius,textile,selvedge,o,true,false)
  tube(c,cloth,.01,end,u=>radius(u)*.53,u=>radius(u)*.97,'#120a224a')
  tube(c,cloth,.04,cuff,u=>left(u)*.82,u=>left(u)*.56,'#ffefc638')
  if(a>18) {
    folds(c,cloth,cuff-.134,inner,amount,unit,shade(.68))
    tube(c,cloth,cuff,end,left,radius,binding,binding,1.4*unit)
    seam(c,cloth,cuff,left(cuff),radius(cuff),selvedge,1.19*unit,.022)
    seam(c,cloth,end,left(end),radius(end),edge,1.14*unit,.016)
    seam(c,cloth,end-.054,left(end)*.84,radius(end)*.78,'#9c482c96',1.65*unit,.048)
  } else seam(c,cloth,end,left(end),radius(end),selvedge,o)
}

export function garmentFolds(c,m,p) {
  const [x,y]=p.chest, length=(m.pelvisY??146)-y
  const span=m.span*(.64+.36*abs(p.dir.c))
  c.save()
  c.transform(span,0,-x,length,x,y)
  for(const {arm,side} of p.limbs){
    const raise=smooth(.54-(arm.joint[1]-arm.root[1])/m.arm*.8)
    const tension=min(1,raise+.36*abs(x)/m.span+abs(p.props.load||0)*.55)
    if(tension<.03)continue
    for(let i=0;i<3;i++){
      const v=.20+.17*i+.09*(1-raise)
      c.globalAlpha=tension*.32
      c.beginPath();c.moveTo(side*.85,v)
      c.quadraticCurveTo(side*.76,v+.085,side*(.61-.24*tension),v+.09+.04*i)
      c.quadraticCurveTo(side*.74,v+.052,side*.85,v-.024)
      c.fillStyle=m.palette?.trim??'#226966';c.fill()
      c.globalAlpha=tension*.32
      c.beginPath();c.moveTo(side*.84,v+.01);c.lineTo(side*.57,v+.09)
      c.lineTo(side*.72,v+.066);c.fillStyle='#ffdf99';c.fill()
    }
  }
  c.restore()
}
