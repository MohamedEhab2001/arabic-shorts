// Absolute-time sampler. Renderer inputs contain data only, never executable cues.
import fs from 'node:fs'
import {structure,fit,centers} from '../../sdk/rig/skeleton.mjs'
import {inertia,anchored} from '../../sdk/rig/gear.mjs'
import {act,speechTrack,gaze} from '../../sdk/rig/face.mjs'
import {applyHands,selectGrip,handPose} from '../../sdk/rig/hands.mjs'
import {bakeViews} from '../../sdk/rig/views.mjs'
import {plantTrack} from './plants.mjs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {pose, audit, contactError, director, talk} from '../../sdk/kinematics/index.mjs'
import {orient, gait, identity, plus} from '../../sdk/kinematics/integrity.mjs'
import {projectHand} from '../../sdk/kinematics/digits.mjs'
import {grasp} from '../../sdk/kinematics/objects.mjs'
import {reachGrip} from '../../sdk/kinematics/director.mjs'
import {expression} from '../../sdk/kinematics/expression.mjs'

const record = v => v && typeof v === 'object' && !Array.isArray(v)
const map = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([k,v]) => [k,fn(v,k)]))

function track(v,t) {
  if (record(v)) return map(v, x => track(x,t))
  if (!Array.isArray(v)) return v
  if (!v.length || !v.every((p,i) => Array.isArray(p) && p.length===2 &&
      p.every(Number.isFinite) && (!i || p[0]>v[i-1][0]))) throw Error('Expected increasing time/value pairs')
  const i = v.findIndex(([time]) => t < time)
  if (i<1) return v.at(i)[1]
  const [a,x]=v[i-1], [b,y]=v[i], u=(t-a)/(b-a)
  return x+(y-x)*u*u*(3-2*u)
}

function merge(a,b) {
  return {...a,...map(b,(v,k) => record(v) ? merge(a?.[k],v) : v)}
}

function origin(m,player,p) {
  return [player.x + (player.action.shift||0)*p.dir.c*player.scale,
          player.y + (p.offset-m.floor)*player.scale]
}

function solve(m,player,objects) {
  if (m.rig && player.action.hands) {
    player.action.handShapes=map(player.action.hands,h=>h.shape??h.kind??null)
  }
  const p=pose(m,player.action)
  const issues=audit(m,p), [x,y]=origin(m,player,p), k=player.scale
  const world = ([a,b,c]) => [x+k*a,y+k*b,k*c]
  const points={chest:world(p.chest)}
  if (m.rig) Object.assign(points,map(centers(m,p),world))
  for (const limb of p.limbs) {
    const {side,arm,leg,hand,graspAt}=limb, s=side===1?'L':'R'
    if (graspAt) {
      if (!contactError(p,side,graspAt).passed) issues.push('grip '+s)
      points[s+'.contact']=world(graspAt)
    }
    for (const [part,bone] of Object.entries({arm,leg})) {
      for (const joint of ['root','joint','tip']) points[s+'.'+part+'.'+joint]=world(bone[joint])
    }
    for (const finger of hand.joints) {
      finger.points.forEach((v,i) => {
        points[s+'.'+finger.name+'.'+i]=world(plus(arm.tip,projectHand(hand,v)))
      })
    }
  }
  if (m.rig && player.items.length) {
    for (const item of player.items) {
      if (!Number.isFinite(item.scale) || item.scale<=0) issues.push('invalid prop scale')
      const obj=objects[item.id]
      if (item.up!=null && obj.height && item.y-obj.height < Math.max(...p.limbs.map(l=>l.arm.root[1]))+(obj.shoulderGap??0)-1e-6) {
        issues.push('load above shoulder clearance')
      }
    }
  }
  if (issues.length) throw Error(player.actor+' '+issues.join(', '))
  if (m.rig) player.attachments=anchored(m,p).map(item=>({...item,world:world(item.at)}))
  player.points=points
  for (const prop of player.items) prop.world=world([prop.x,prop.y,prop.depth])
}

// One physical prop may have two simultaneous grips, even across differently sized actors.
function place(spec,players,models,obj,t) {
  const {id,owner,grips=[],...tracks}=spec
  const item={id,z:obj.layer??52,depth:obj.depth??60,scale:1,tilt:0,...track(tracks,t)}
  const host=players[owner]
  host.items.push(item)
  const base=a=>origin(models[a.actor],a,pose(models[a.actor],a.action))
  const [x,y]=base(host)
  for (const grip of grips) {
    const {actor,side,wrap=false,reach=1,dx=0,dy=0}=track(grip,t)
    const receiver=players[actor], m=models[actor], a=receiver.action
    const [u,v]=base(receiver), k=host.scale/receiver.scale
    const point=[(x-u)/receiver.scale+(item.x+dx)*k,(y-v)/receiver.scale+(item.y+dy)*k,item.depth*k]
    // Keep the elbow behind the reaching hand in presentation space,
    // even when the actor turns or raises a tilted shaft above the chest.
    const yaw=a.yaw??0, angle=side*Math.PI/2+item.tilt
    const relaxed=[.35*side,1,-.22]
    // Bias high reaches downwards so the elbow clears the shoulder in projection.
    const raised=Math.min(1,Math.max(0,-point[1]/(.31*(m.arm+m.fore))))
    const reaching=[-Math.sin(angle),1.4+raised+Math.cos(angle),.72]
    const pole=orient(-yaw).rotate(relaxed.map((x,i)=>x+(reaching[i]-x)*reach))
    const hand=grasp(m,side,point,obj,{yaw,angle,pole})
    if (m.rig) {
      const shape=selectGrip(obj)
      handPose(m,shape)
      hand.shape=shape
    }
    if (reach<0 || reach>1 || a.hands?.[side]) throw Error('Invalid grip assignment')
    const rest=orient(-yaw).rotate([side*m.span*2.18,(m.arm+m.fore)*.7,m.span*1.06])
    a.hands??={}
    a.hands[side]=reachGrip(m,side,hand,rest,reach,side*2.72)
    if (wrap) {
      a.contactPlanes??={}
      a.contactPlanes[side]={depth:item.z*k,wrap:true}
    }
  }
}

export function sampler(data,rows=[]) {
  rows=speechTrack(rows)
  const models=map(data.actors,m=>identity({revision:1,gear:[],palette:{skin:'#dfad80',trim:'#207076'},...m}))
  for (const model of Object.values(models)) if (model.rig) structure(model)
  const objects=data.objects??{}, command=director(models,objects)
  const [w,h]=data.view??[data.width,data.height]
  const clips=data.clips.map(clip=>({...clip,players:clip.players.map(p=>{
    const mode=p.action??'pose'
    if (['pose','walk','run'].includes(mode)) return {...p,run:time=>({
      action:{time,...(mode==='pose'?{}:{move:mode,yaw:90,dynamic:true})}
    })}
    return {...p,run:command({...p,...(mode==='react'?p.options:{})})}
  })}))
  function samplePlayer(p,t,time) {
    const m=models[p.actor], seconds=(p.offset??0)+t*(p.speed??1)
    const sample=p.run(seconds), action=merge(sample.action,track(p.tracks??{},t))
    const {scale,y:base}=fit(m,p,track(p.scale,t),track(p.y,t))
    if (!(scale>0)) throw Error('Scale must be positive')
    applyHands(m,action,objects,p)
    if (m.rig) act(m,action,p,rows,time)
    else {
      if (p.emotion) action.face=expression(p.emotion,action.face)
      if (p.speaker) action.face={...action.face,...talk(rows,p.speaker,time)}
    }
    let x=track(p.x,t)+scale*(sample.root?.[0]??0)
    const y=base+scale*(sample.root?.[1]??0)
    if (p.advance) x+=scale*gait(action.time,action.move==='run',m).advance
    return {x,y,scale,action,sample}
  }
  function firstFrame(seconds) {
    const frame=Math.ceil(seconds*data.fps)
    return (frame-1)/data.fps>=seconds ? frame-1 : frame
  }
  // Bake support corrections once per take so seeking cannot depend on playback order.
  for (const clip of clips) for (const p of clip.players) {
    if (!p.lockFeet && !models[p.actor].rig) continue
    const start=firstFrame(clip.start)
    const length=firstFrame(clip.end)-start
    const steps=Array.from({length},(_,i)=>{
      const time=(start+i)/data.fps
      return samplePlayer(p,time-clip.start,time)
    })
    if (p.lockFeet) p.locked=plantTrack(models[p.actor],steps)
    if (models[p.actor].rig) {
      p.views=bakeViews(steps.map(s=>s.action))
      p.follow=inertia(models[p.actor],steps,data.fps)
    }
    p.first=start
  }
  return frame=>{
    if (!Number.isInteger(frame)||frame<0||frame>=Math.round(data.duration*data.fps)) throw Error('Frame outside shot')
    const time=frame/data.fps, clip=clips.find(c=>c.start<=time&&time<c.end)
    const t=time-clip.start, camera={x:w/2,y:h/2,zoom:1,...track(clip.camera??{},t)}
    if (!(camera.zoom>0)) throw Error('Camera zoom must be positive')
    const players=Object.create(null)
    for (const p of clip.players) {
      let {x,y,scale,action,sample}=samplePlayer(p,t,time)
      if (p.locked) x=p.locked[frame-p.first]
      if (p.views) action.view=p.views[frame-p.first]
      if (p.follow) {
        action.follow=p.follow[frame-p.first]
        action.dynamic=true
      }
      const items=[]
      if (sample.object) {
        const obj=objects[p.target]
        items.push({id:p.target,z:obj.layer,depth:obj.depth,scale:1,tilt:0,...sample.object})
      }
      players[p.actor]={actor:p.actor,x,y,scale,action,items}
      if (models[p.actor].rig && p.speaker) players[p.actor].speaker=p.speaker
    }
    for (const spec of clip.props??[]) place(spec,players,models,objects[spec.id],t)
    const cast=clip.players.map(({actor})=>players[actor])
    gaze(cast,rows,time)
    for (const a of cast) solve(models[a.actor],a,objects)
    const row=rows.find(r=>time>=r.t && time<r.t+r.d)
    const caption=row?.subs?.findLast(([start])=>start<=time-row.t)?.[1]??''
    return {frame,time,camera,players:cast,caption}
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [source,dest]=process.argv.slice(2), read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
  const data=read(source)
  const sample=sampler(data,data.speech?read(path.resolve(path.dirname(source),data.speech)):[])
  const fd=fs.openSync(dest,'wx')
  try {
    for (let i=0;i<Math.round(data.duration*data.fps);i++) {
      try { fs.writeFileSync(fd,JSON.stringify(sample(i))+'\n') }
      catch (e) { throw Error('Frame '+i+': '+e.message,{cause:e}) }
    }
  } finally { fs.closeSync(fd) }
}
