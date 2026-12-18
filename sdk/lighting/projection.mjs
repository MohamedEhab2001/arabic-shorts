// Project infinite strips from a set or camera track. Units are fractions
// of the frame width, measured at half-height. A window passes light inside.
export function projectors(o,w,h){
  const time=o.time??0
  const bands=(o.bands??[]).map(b=>({
    x:w*(b.center+time*(b.speed??0)),slope:b.slope??0,extent:b.width*w*.5,
    fade:Math.max(.5,w*(b.feather??.025)),opacity:b.opacity??1,window:!!b.window
  }))
  if(!bands.length)return null
  return (x,y)=>{
    let transmission=1
    for(let i=0;i<bands.length;i++){
      const b=bands[i],d=Math.abs(x-b.x-b.slope*(y-.5*h))
      const t=Math.max(0,Math.min(1,.5+(b.extent-d)/(2*b.fade)))
      const inside=t*t*(3-2*t)
      transmission*=1-b.opacity*(b.window?1-inside:inside)
    }
    return transmission
  }
}

// The same projection can be painted onto a plate without reading its pixels.
export function projectPlate(ctx,o){
  const {width:w,height:h}=ctx.canvas
  ctx.save()
  try{
    ctx.resetTransform()
    for(const band of o.bands??[]){
      const x=w*(band.center+(band.speed??0)*(o.time??0)),r=.5*band.width*w
      const softness=Math.max(.5,w*(band.feather??.025))
      const d=r+softness,k=band.slope??0
      const a=(o.plateShadow??.34)*(band.opacity??1)
      const opacity=t=>'rgba(15,15,48,'+a*(band.window?1-t:t)+')'
      ctx.save()
      ctx.translate(x,.5*h);ctx.transform(1,0,k,1,0,0)
      const ramp=ctx.createLinearGradient(-d,0,d,0)
      for(let i=0;i<=32;i++){
        const t=Math.min(1,Math.min(i,32-i)*d/(32*softness))
        ramp.addColorStop(i/32,opacity(t*t*(3-2*t)))
      }
      ctx.fillStyle=ramp
      const width=w+Math.abs(x)+h*Math.abs(k)
      ctx.fillRect(-width,-h,2*width,2*h)
      ctx.restore()
    }
  }finally{ctx.restore()}
}
