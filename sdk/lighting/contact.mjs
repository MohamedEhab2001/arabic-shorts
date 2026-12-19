// Fade each footprint independently as the ankle leaves the floor.
export function contacts(ctx,feet,ground,sole,radius,strength=.42){
  if(!(radius>0)||!feet.length)return
  ctx.save()
  try{
    ctx.resetTransform()
    for(const foot of feet){
      const [x,y]=foot
      const floor=typeof ground==='function'?ground(foot):ground
      const k=Math.max(0,1-Math.abs(y+sole-floor)/radius)
      if(k===0)continue
      ctx.save()
      ctx.translate(x,floor)
      ctx.scale(radius*(2-k),radius*.22)
      const ink=ctx.createRadialGradient(0,0,0,0,0,1)
      ink.addColorStop(0,'rgba(26,10,19,'+Math.min(1,strength*k)+')')
      ink.addColorStop(1,'rgba(26,10,19,0)')
      ctx.fillStyle=ink
      ctx.fillRect(-1,-1,2,2)
      ctx.restore()
    }
  }finally{ctx.restore()}
}

// Estimate contact occlusion from nearby, higher parts in the same drawing.
// Ignore distant surfaces so a lifted hand cannot blacken a faraway leg.
export function contactField(w,h,z,owner,radius,forms=[]){
  const field=new Float32Array(w*h)
  for(let i=0;i<z.length;i++){
    if(!owner[i])continue
    const x=i%w,y=(i-x)/w
    const receiver=forms[owner[i]-1]
    let sum=0
    for(const r of [Math.max(1,radius>>1),radius]){
      for(const delta of [-r,r,-r*w,r*w]){
        if((delta===-r&&x<r)||(delta===r&&x+r>=w)||(delta===-r*w&&y<r)||(delta===r*w&&y+r>=h))continue
        const j=i+delta
        if(!owner[j]||owner[i]===owner[j])continue
        const caster=forms[owner[j]-1]
        if((receiver?.face||caster?.face)&&caster?.order<=receiver?.order)continue
        const dz=(z[j]-z[i])/radius
        if(dz>0)sum+=Math.min(1,dz)*Math.max(0,1-dz*.067)*(delta===-r*w?1.5:1)
      }
    }
    field[i]=Math.min(1,sum*.32)
  }
  return field
}
