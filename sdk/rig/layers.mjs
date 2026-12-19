import {placement} from './gear.mjs'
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
  else if (slot==='shoe') {
    const reach=Math.abs(p.dir.s)
    const turn=reach<.2?item.side:Math.sign(p.dir.s)
    c.rotate((limb.foot.plant?0:limb.foot.pitch*reach*turn)+(p.props.ankleRotation?.[item.side]??0))
    sx*=turn*(.61+.46*reach)
  }
  else if (slot==='head') c.rotate(p.face.tilt??0)
  if (slot!=='shoe' && item.side===-1) sx=-sx
  if (item.flip && slot!=='shoe') sx=-sx
  c.scale(sx,sy)
  for (const key of ['color','line']) c.drawImage(images.get(layer[key]),-pivot[0],-pivot[1])
}

export async function packageArtist(m,objects={}) {
  const props=await loadImages(Object.fromEntries(Object.entries(objects)
    .filter(([,o])=>typeof o.artwork==='string'&&o.artwork.startsWith('data:image/png;base64,'))
    .map(([id,o])=>[id,o.artwork])))
  const images=await loadImages(m.rig.images)
  const paint=Object.fromEntries(Object.entries(illustration).map(([slot,fallback])=>[slot,(c,m,p,item)=>{
    const view=(slot==='head'?p.props.view?.head:p.props.view)??{name:'front'}
    if(slot==='accessory'){
      const key='gear.'+item.gear.id
      const layers=m.rig.views[view.name].layers??{}
      const layer=(view.left&&layers[key+'.left'])||layers[key]
      if(!layer)return fallback(c,m,p,item)
      const {at,angle,anchor,root,width}=placement(p,item)
      if(anchor){
        c.beginPath();c.moveTo(...root);c.lineTo(...anchor)
        c.strokeStyle=m.palette.strap??m.palette.trim;c.lineWidth=m.span*.16;c.stroke()
      }
      const scale=layer.width/images.get(layer.color).width
      c.translate(at[0],at[1]);c.rotate(angle)
      c.scale(scale*(width??1)*(view.left&&!layers[key+'.left']?-1:1),scale)
      for(const name of ['color','line'])c.drawImage(images.get(layer[name]),-layer.pivot[0],-layer.pivot[1])
      return
    }
    function planesFor(frame) {
      const layers=m.rig.views[frame.name].layers??{}
      const names=slot==='leg'?['thigh','shin']:[slot]
      const pair=slot==='leg'?['thigh','shin']:['sleeve','forearm']
      const plane=name=>{
        if(name==='head' && p.face.open>.08){
          const pose=p.face.round>.45?'round':p.face.open>.44?'tall':'mid'
          const key='head.'+pose
          if(layers[key])return layers[key]
        }
        return (frame.left && layers[name+'.left'])||layers[name]
      }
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
      if(props.has(item.id))g.drawImage(props.get(item.id),-w,-h,2*w,h)
      else{
        g.fillStyle=obj.color??'#c38b40'
        g.fillRect(-w,obj.height?-h:-h/2,2*w,h)
      }
      g.restore()
    }}))
    render(c,player.x,player.y,player.scale/model.height,{...player.action,noShadow:true},items)
  }
}
