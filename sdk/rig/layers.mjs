import {performer} from '../kinematics/profile.mjs'
import {textureRows,paintTexture} from '../mesh/texture.mjs'
import {illustration} from './illustration.mjs'

async function loadImages(images) {
  return new Map(await Promise.all(Object.entries(images??{}).map(async ([name,src])=>{
    const image=new Image()
    image.src=src
    await image.decode()
    return [name,image]
  })))
}

function registered(c,m,p,item,layer,images) {
  const limb=p.limbs.find(l=>l.side===item.side)
  const {slot}=item, {width,pivot}=layer
  const {arm,leg}=limb??{}
  let origin, end
  if (slot==='head') origin=p.chest
  if (slot==='body') origin=p.chest
  if (slot==='sleeve') [origin,end]=[arm.root,arm.joint]
  if (slot==='forearm') [origin,end]=[arm.joint,arm.tip]
  if (slot==='hand') origin=arm.tip
  if (slot==='thigh') [origin,end]=[leg.root,leg.joint]
  if (slot==='shin') [origin,end]=[leg.joint,leg.tip]
  if (slot==='shoe') origin=leg.tip
  const image=images.get(layer.color)
  if (end && m.rig.appearance.style?.deform===true) {
    const chain=slot==='sleeve'||slot==='forearm'?arm:leg
    const rows=textureRows(chain,item.diameter,layer,image,
      slot==='forearm'||slot==='shin',(item.side===-1)!==Boolean(item.flip),
      m.rig.appearance.overlap??.09,m.rig.appearance.style.fabric)
    if (rows) return paintTexture(c,[image,images.get(layer.line)],rows)
  }
  c.translate(origin[0],origin[1])
  let sx=width/image.width, sy=sx
  if (end) {
    const x=end[0]-origin[0], y=end[1]-origin[1]
    c.rotate(Math.atan2(-x,y))
    const overlap=width*(m.rig.appearance.overlap??.09)
    sy=(Math.hypot(x,y)+overlap)/Math.max(1,image.height-pivot[1])
  } else if (slot==='hand') c.rotate(limb.hand.angle)
  else if (slot==='shoe') c.rotate(p.props.ankleRotation?.[item.side]??0)
  else if (slot==='head') c.rotate(p.face.tilt??0)
  if (item.side===-1) sx=-sx
  if (item.flip) sx=-sx
  c.scale(sx,sy)
  for (const key of ['color','line']) c.drawImage(images.get(layer[key]),-pivot[0],-pivot[1])
}

export async function packageArtist(m) {
  const images=await loadImages(m.rig.images)
  const paint=Object.fromEntries(Object.entries(illustration).map(([slot,fallback])=>[slot,(c,m,p,item)=>{
    const view=(slot==='head'?p.props.view?.head:p.props.view)??{name:'front'}
    function planesFor(frame) {
      const layers=m.rig.views[frame.name].layers??{}
      const names=slot==='leg'?['thigh','shin']:[slot]
      const pair=slot==='leg'?['thigh','shin']:['sleeve','forearm']
      const plane=name=>(frame.left && layers[name+'.left'])||layers[name]
      const diameter=Math.max(...pair.map(name=>plane(name)?.width??0))
      return names.map(name=>{
        const left=frame.left && layers[name+'.left']
        return [name,plane(name),frame.left && !left,diameter]
      })
    }
    function paintPose(planes,opacity) {
      for (const [name,layer,flip,diameter] of planes) {
        c.save()
        c.globalAlpha*=opacity
        registered(c,m,p,{...item,slot:name,flip,diameter},layer,images)
        c.restore()
      }
    }
    // Keep articulated contact points and facial gestures live during action.
    if (slot==='hand' && (p.props.handShapes?.[item.side] || p.limbs.some(l=>l.side===item.side && l.hand.object))) {
      return fallback(c,m,p,item)
    }
    const current=planesFor(view)
    if (current.some(([,layer])=>!layer)) return fallback(c,m,p,item)
    const prior=view.previous && planesFor(view.previous)
    if (prior?.every(([,layer])=>layer)) {
      paintPose(prior,.5)
      paintPose(current,.75)
    } else paintPose(current,1)
  }]))
  const render=performer(m,paint)
  return (c,model,player)=>{
    const items=player.items.map(item=>({slot:'prop',z:item.z,paint(g){
      g.save()
      g.translate(item.x,item.y)
      g.rotate(item.tilt)
      g.scale(item.scale,item.scale)
      const obj=item.dimensions??{}
      const w=obj.width??obj.radius??12, h=obj.height??32
      g.fillStyle=obj.color??'#c38b40'
      g.fillRect(-w,obj.height?-h:-h/2,2*w,h)
      g.restore()
    }}))
    render(c,player.x,player.y,player.scale/model.height,{...player.action,noShadow:true},items)
  }
}
