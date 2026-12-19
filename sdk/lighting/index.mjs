import {paper,inkSampler} from './material.mjs'
import {projectors} from './projection.mjs'
export {projectPlate} from './projection.mjs'
import {contactField} from './contact.mjs'
export {contacts} from './contact.mjs'
import {surface,soften} from './surface.mjs'
export {volumes} from './surface.mjs'
const clamp=x=>Math.min(1,Math.max(0,x))
export function smooth(v){const a=clamp(v);return a*a*(3-2*a)}
export function direction(azimuth,elevation) {
  const a=azimuth*Math.PI/180,b=elevation*Math.PI/180
  if(!Number.isFinite(a+b))throw Error('non-finite direction')
  return [Math.sin(a)*Math.cos(b),-Math.sin(b),Math.cos(a)*Math.cos(b)]
}

// Operate on an isolated, straight-alpha drawing. RGB only, no silhouette growth.
export function lightLayer(image,forms,o={},normalMap) {
  const {width:w,height:h,data}=image
  const {nx,ny,z,owner}=surface(image,forms,normalMap)
  const scratch=new Float32Array(w*h)
  if(!normalMap){soften(nx,image,scratch);soften(ny,image,scratch)}
  const [lx,ly,lz]=direction(o.azimuth??-45,o.elevation??31)
  const key=o.key??1,fill=o.fill??.56
  const color=o.color??[1,.90,.73],shadow=o.shadow??[.72,.81,1]
  const saturation=o.saturation??1
  const edgeWidth=o.rimWidth??.008, rim=o.rim??.38
  const edgeColor=o.rimColor??color
  // A backlight wraps around both sides. A side light catches only its side.
  const wrap=clamp(-lz),radius=Math.max(1,edgeWidth*Math.min(w,h))
  const opacity=(x,y)=>x<0||y<0||x>=w||y>=h?1:data[4*(y*w+x)+3]/255
  const floorColor=o.bounceColor??[1,.53,.24],bounce=o.bounce??.13
  const ao=o.ao??.32
  const shade=ao>0?contactField(w,h,z,owner,Math.max(1,Math.round(Math.min(w,h)*(o.contactRadius??.016))),forms):null
  if(shade)soften(shade,image,scratch)
  const mask=projectors(o,w,h)
  const brush=(o.texture??0)>0?paper(forms,o.seed):null
  const line=o.line??0
  const ink=line>0?inkSampler(image,Math.max(1,Math.min(6,Math.round(Math.min(w,h)*.004)))):null
  const half=Math.max(.001,o.softness??.28)
  const threshold=o.threshold??.22
  for(let i=0;i<w*h;i++){
    const j=i*4
    if(!data[j+3])continue
    const x=i%w,y=(i-x)/w
    const nz=Math.sqrt(Math.max(0,1-nx[i]*nx[i]-ny[i]*ny[i]))
    const facing=nx[i]*lx+ny[i]*ly+nz*lz
    const pass=(mask?mask(x+.5,y+.5):1)*(o.transmission?clamp(o.transmission(x+.5,y+.5,z[i])):1)
    const lit=pass*smooth(.5+(facing-threshold)/(2*half))
    const direct=key*lit*(.69+.31*clamp(facing))
    const reflected=bounce*clamp(ny[i])*(1-.65*lit)
    const grain=brush?o.texture*(1-.66*lit)*brush(owner[i],x+.5,y+.5):0
    let edge=0
    if(rim>0&&edgeWidth>0){
      const dx=radius*(lx+wrap*nx[i]),dy=radius*(ly+wrap*ny[i])
      for(let s=1;s<=4;s++)edge+=(1-opacity(Math.round(x+dx*s*.25),Math.round(y+dy*s*.25)))*.25
      edge*=pass*rim*(.73+.27*wrap)
    }
    const local=ink?ink(j,x,y):-1
    for(let c=0;c<3;c++){
      const pigment=(local>>((2-c)*8))&255
      const base=local<0?data[j+c]:data[j+c]*(1-line*.32)+pigment*line*(.10+.18*lit)
      const ambient=fill*(1+(shadow[c]-1)*saturation*(1-.66*lit))
      const gain=(ambient+.66*direct*color[c])*(1-(shade?ao*shade[i]:0))
      const value=base*gain*(1+grain)+reflected*(60+base*.58)*floorColor[c]+(255-base*.45)*edge*edgeColor[c]
      // Preserve detail in pale skin under a strong key.
      data[j+c]=value<210?value:210+45*(value-210)/(value-165)
    }
  }
  return image
}
export {atmosphere} from './air.mjs'
export {resolveLook,projectActor} from './shot.mjs'
