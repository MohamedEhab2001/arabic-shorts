function canvas(width,height) {
  return Object.assign(document.createElement('canvas'),{width,height})
}
async function image(name) {
  const im=new Image()
  im.src='/asset/'+name
  await im.decode()
  return im
}

// A small unskinned rig for checking a new model before artwork is supplied.
function preview(c,m,a) {
  const points=a.points, ink=m.palette?.trim||'#185e68', skin=m.palette?.skin||'#f3b882'
  const line=(u,v,width,color)=>{
    c.lineWidth=width*a.scale
    c.strokeStyle=color
    c.beginPath()
    c.moveTo(...u.slice(0,2))
    c.lineTo(...v.slice(0,2))
    c.stroke()
  }
  c.lineCap='round'
  for (const s of ['L.','R.']) {
    const p=n=>points[s+n]
    line(p('arm.root'),p('leg.root'),m.span*.95,ink)
    for (const part of ['arm.','leg.']) {
      line(p(part+'root'),p(part+'joint'),m.span*.5,ink)
      line(p(part+'joint'),p(part+'tip'),m.span*.37,part==='arm.'?skin:ink)
    }
    for (const digit of ['thumb','index','middle','ring','little']) {
      for (let i=0;i<3;i++) line(p(digit+'.'+i),p(digit+'.'+(i+1)),4,skin)
    }
  }
  const [x,y]=points.chest
  line([x,y-1.6*m.span*a.scale],[x,y-1.7*m.span*a.scale],m.span*2.25,skin)
  for (const item of a.items) {
    const [u,v]=item.world
    line([u,v],[u,v+1],30,'#c98531')
  }
}

export async function setup(data,mode,adapter,advanced) {
  const {width:W,height:H}=data, [w,h]=data.view??[W,H]
  const bg=canvas(W,H), fg=canvas(W,H), out=canvas(W,H)
  const b=bg.getContext('2d'), f=fg.getContext('2d'), c=out.getContext('2d')
  const plate=data.background?await image('background'):null
  const artists=new Map()
  if (!adapter) for (const [role,m] of Object.entries(data.actors)) {
    if (!m.rig) continue
    const {packageArtist}=await import('/sdk/rig/layers.mjs')
    artists.set(role,await packageArtist(m))
  }
  const artist=adapter?.create?await adapter.create(data):null
  if (adapter && !adapter.create) throw Error('Art module needs create(shot)')
  return row=>{
    const {camera,players,time}=row
    const {zoom,x,y}=camera
    for (const g of [b,f]) {
      g.resetTransform()
      g.clearRect(0,0,W,H)
      g.translate(W/2,H/2)
      g.scale(zoom*W/w,zoom*H/h)
      g.translate(-x,-y)
      g.imageSmoothingQuality='high'
    }
    b.save()
    b.resetTransform()
    b.fillStyle='#f2e6cf'
    b.fillRect(0,0,W,H)
    b.restore()
    if (plate) {
      const [pw,ph]=data.backgroundSize??[w,h], k=Math.max(pw/plate.width,ph/plate.height)
      b.drawImage(plate,(w-k*plate.width)/2,(h-k*plate.height)/2,plate.width*k,plate.height*k)
    }
    for (const a of players) {
      b.save()
      b.translate(a.x,a.y)
      b.scale(a.scale,a.scale)
      const r=data.actors[a.actor].span*2.7
      const shadow=b.createRadialGradient(0,0,0,0,0,r)
      shadow.addColorStop(0,'#1a0b09a0')
      shadow.addColorStop(1,'#27120a00')
      b.scale(1,.13)
      b.fillStyle=shadow
      b.fillRect(-r,-r,r*2,r*2)
      b.restore()
      f.save()
      const draw=artist??artists.get(a.actor)??preview
      for (const item of a.items) item.dimensions=data.objects[item.id]
      draw(f,data.actors[a.actor],a,row)
      f.restore()
    }
    if (mode==='cinematic') return {background:bg.toDataURL(),subject:fg.toDataURL()}
    if (advanced) return {frames:advanced(bg,fg,data.lights??{},time).toDataURL()}
    c.drawImage(bg,0,0)
    c.drawImage(fg,0,0)
    return {frames:out.toDataURL()}
  }
}
