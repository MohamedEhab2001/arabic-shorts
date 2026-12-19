// Orthographic ground projection. The actor canvas must still be isolated.
// The projection is clipped below the contact line and softens with distance.
export function groundShadow(ctx,layer,scratch,ground,look={},opacity=.3){
 if(!Number.isFinite(ground)||!Number.isFinite(opacity)||opacity<0||opacity>1)throw Error('Invalid shadow plane')
 const w=layer.width,h=layer.height
 if(scratch===layer||scratch===ctx.canvas||scratch.width!==w||scratch.height!==h)throw Error('Shadow buffer mismatch')
 if(ground>=h||ground<0||opacity===0)return
 const az=(look.azimuth??0)*Math.PI/180
 const altitude=Math.max(12,Math.min(80,look.elevation??30))*Math.PI/180
 const extent=.31/Math.tan(altitude),dx=extent*Math.sin(az),dy=.105+.08*Math.abs(Math.cos(az))
 const g=scratch.getContext('2d')
 g.save()
 try{
  g.resetTransform();g.clearRect(0,0,w,h)
  g.setTransform(1,0,dx,-dy,-ground*dx,ground*(1+dy))
  g.drawImage(layer,0,0)
  g.resetTransform()
  g.globalCompositeOperation='source-in'
  const wash=g.createLinearGradient(0,ground,0,ground+h*dy)
  wash.addColorStop(0,'#211229');wash.addColorStop(.65,'rgba(33,20,52,.55)');wash.addColorStop(1,'rgba(36,34,71,.07)')
  g.fillStyle=wash;g.fillRect(0,0,w,h)
 }finally{g.restore()}
 ctx.save()
 try{
  ctx.resetTransform()
  ctx.beginPath();ctx.rect(0,ground,w,h-ground);ctx.clip()
  ctx.globalAlpha=opacity
  ctx.filter='blur('+Math.max(1,Math.round(w/340))+'px)'
  ctx.drawImage(scratch,0,0)
 }finally{ctx.restore()}
}
// One light source with world-space blockers projected at the current camera.
export function blockers(centers,width,viewWidth,{slope=.18,feather=.04,opacity=.8}={}){
 if(![width,viewWidth,slope,feather,opacity,...centers].every(Number.isFinite)||!(width>0&&viewWidth>0&&feather>=0&&opacity>=0&&opacity<=1))throw Error('Invalid light blocker')
 return centers.map(x=>({center:x/viewWidth,width:width/viewWidth,slope,feather,opacity}))
}
