import {projectors} from './projection.mjs'
const clamp=x=>Math.max(0,Math.min(1,x))
const fract=x=>x-Math.floor(x)
export function motes(o,w,h) {
  const mask=projectors(o,w,h),t=o.time??0
  let seed=(o.seed??19)|0
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const output=[]
  for(let i=0;i<Math.min(600,o.dust??0);i++){
    const speed=.4+rand(),a=rand()*Math.PI*2
    const u=fract(rand()+.012*t*speed+.011*Math.sin(a+t*.76))
    const v=fract(rand()-.024*t*speed+.008*Math.cos(a+t))
    const x=w*u,y=h*v,visibility=mask?mask(x,y):1
    const fade=clamp(Math.min(u,v,1-u,1-v)*16)
    const alpha=fade*visibility*(.23+.13*Math.sin(a+t*1.6)+.27*rand())
    output.push([x,y,(.00045+rand()**3*.00185)*w,alpha])
  }
  return output
}
// Mixed openings and blockers share the same transmission field as the
// diffuse pass. Keep the direct gradient path for a single opening.
export function rayField(o,w,h) {
  const pass=projectors(o,w,h)
  const windows=o.bands.filter(b=>b.window)
  return (x,y)=>{
    let value=0
    for(const b of windows){
      const d=x-w*(b.center+(b.speed??0)*(o.time??0))-(b.slope??0)*(y-h*.5)
      const u=.5+.5*d/(b.width*w*.5+Math.max(.5,(b.feather??.025)*w))
      if(u>=0&&u<=1)value=Math.max(value,(b.opacity??1)*(
        .68+.16*Math.cos(41*u)+.09*Math.cos(89*u)+.07*Math.cos(113*u)))
    }
    return clamp(value*o.rays*pass(x,y))
  }
}
function mixedRays(ctx,o,w,h,color){
  const parent=ctx.canvas
  const layer=parent.ownerDocument?parent.ownerDocument.createElement('canvas'):new parent.constructor(w,h)
  layer.width=w;layer.height=h
  const g=layer.getContext('2d'),image=g.createImageData(w,h)
  const sample=rayField(o,w,h),pixels=image.data
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const v=sample(x+.5,y+.5)
    if(!v)continue
    const j=4*(y*w+x)
    pixels[j]=color[0];pixels[j+1]=color[1];pixels[j+2]=color[2];pixels[j+3]=255*v
  }
  g.putImageData(image,0,0)
  ctx.drawImage(layer,0,0)
}
export function atmosphere(ctx,o){
  const {width:w,height:h}=ctx.canvas
  const color=(o.airColor??o.color??[1,.8,.51]).map(v=>Math.round(255*clamp(v)))
  const tint=a=>'rgba('+color.join(',')+','+clamp(a)+')'
  ctx.save()
  try{
    ctx.resetTransform()
    ctx.globalCompositeOperation='screen'
    if(o.haze){
      const mist=ctx.createLinearGradient(0,0,0,h)
      mist.addColorStop(0,tint(o.haze*.24));mist.addColorStop(.53,tint(o.haze));mist.addColorStop(1,tint(0))
      ctx.fillStyle=mist;ctx.fillRect(0,0,w,h)
    }
    const bands=o.bands??[]
    const mixed=bands.length>1&&o.rays&&bands.some(b=>b.window)
    if(mixed)mixedRays(ctx,o,w,h,color)
    for(const b of mixed?[]:bands){
      if(!b.window||!o.rays)continue
      const r=w*b.width*.5,soft=Math.max(.5,(b.feather??.025)*w)
      if(!r)continue
      ctx.save()
      ctx.translate(w*(b.center+(o.time??0)*(b.speed??0)),h*.5)
      ctx.transform(1,0,b.slope??0,1,0,0)
      const span=r+soft
      const shaft=ctx.createLinearGradient(-span,0,span,0)
      for(let i=0;i<=80;i++){
        const u=i/80
        const a=clamp(Math.min(u,1-u)*span/soft)
        const striation=.68+.16*Math.cos(41*u)+.09*Math.cos(89*u)+.07*Math.cos(113*u)
        shaft.addColorStop(u,tint(a*a*(3-2*a)*striation*(b.opacity??1)*o.rays))
      }
      ctx.fillStyle=shaft
      ctx.fillRect(-span,-h,span*2,h*2)
      ctx.restore()
    }
    for(const [x,y,r,a] of motes(o,w,h)){
      if(a<.005)continue
      ctx.fillStyle=tint(a)
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
    }
  }finally{ctx.restore()}
}
