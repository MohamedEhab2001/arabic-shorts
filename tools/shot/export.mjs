// Absolute-time sampler. Renderer inputs contain data only, never executable cues.
import fs from 'node:fs'
import {perform,poseFrame} from '../../sdk/performance/index.mjs'
import {structure,fit,centers} from '../../sdk/rig/skeleton.mjs'
import {inertia,anchored} from '../../sdk/rig/gear.mjs'
import {act,speechTrack,gaze} from '../../sdk/rig/face.mjs'
import {applyHands,selectGrip,handPose} from '../../sdk/rig/hands.mjs'
import {bakeViews} from '../../sdk/rig/views.mjs'
import {plantTrack} from './plants.mjs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {pose, audit, contactError, director, talk} from '../../sdk/kinematics/index.mjs'
import {orient, gait, identity, plus, sub, solve as chain} from '../../sdk/kinematics/integrity.mjs'
import {ramp} from '../../sdk/kinematics/dynamics.mjs'
import {projectHand} from '../../sdk/kinematics/digits.mjs'
import {grasp} from '../../sdk/kinematics/objects.mjs'
import {bindLoad,reachGrip} from '../../sdk/kinematics/director.mjs'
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

function solve(m,player,objects,inspect) {
  // Rebind after performance, yaw and pose tracks have moved the shoulders.
  // The corrected pivot is also the source for the exported world position.
  for (const item of player.items) {
    const target=objects[item.id]
    if (item.up==null || !target.contact) continue
    const bound=bindLoad(m,player.action,item,target)
    player.action=bound.action
    Object.assign(item,bound.object)
  }
  if (m.rig && player.action.hands) {
    player.action.handShapes=map(player.action.hands,h=>h.shape??h.kind??null)
  }
  const p=pose(m,player.action)
  // The quality collector runs the same audit through anatomy and retains all
  // failing frame numbers. Ordinary exports still fail on the first bad pose.
  const issues=inspect?[]:audit(m,p), [x,y]=origin(m,player,p), k=player.scale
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
  if (inspect) inspect(m,p,player,issues)
  else if (issues.length) throw Error(player.actor+' '+issues.join(', '))
  if (m.rig) player.attachments=anchored(m,p).map(item=>({...item,world:world(item.at)}))
  player.points=points
  for (const prop of player.items) prop.world=world([prop.x,prop.y,prop.depth])
}

// Limit elbow retreat during a handoff. In camera space the possible elbows
// form a circle normal to the shoulder-wrist axis. Rotate the bend around it,
// keeping the wrist, grip and both bone lengths fixed.
function handoffPole(m,side,root,hand,yaw) {
  const camera=orient(yaw), pole=camera.rotate(hand.pole)
  const {joint,tip}=chain(root,camera.rotate(hand.at),pole,m.arm,m.fore)
  const lag=side*(root[0]-joint[0])/m.arm, limit=.03
  const delta=sub(tip,root), length=Math.hypot(...delta)
  const weight=ramp(lag,limit,limit+.08)*ramp(hand.reach,0,.6)*ramp(delta[1]/m.arm,-.21,.14)
  if (!weight) return hand.pole
  const [x,y,z]=delta.map(v=>v/length), q=Math.hypot(y,z)
  const center=(length**2+m.arm**2-m.fore**2)/(2*length)
  const radius=Math.sqrt(Math.max(0,m.arm**2-center**2))
  // Fade out on a straight arm or an axis parallel to screen X.
  const influence=weight*ramp(z,0,.15)*ramp(q*radius/m.arm,.02,.1)
  if (!influence) return hand.pole
  // Horizontal and downward directions in the circle plane.
  const across=[q,-x*y/q,-x*z/q], down=[0,z/q,-y/q]
  const bend=joint.map((v,i)=>(v-root[i]-delta[i]*center/length)/radius)
  const blend=influence*ramp(bend[1]*down[1]+bend[2]*down[2],0,.2)
  const u=Math.max(-.96,Math.min(.96,(-side*limit*m.arm-x*center)/(q*radius)))
  const v=Math.sqrt(1-u*u)
  return orient(-yaw).rotate(bend.map((b,i)=>b+blend*(u*across[i]+v*down[i]-b)))
}

// One physical prop may have two simultaneous grips, even across differently sized actors.
function place(spec,players,models,obj,t) {
  const {id,owner,grips=[],...tracks}=spec
  const item={id,z:obj.layer??52,depth:obj.depth??60,scale:1,tilt:0,...track(tracks,t)}
  const host=players[owner]
  host.items.push(item)
  const [x,y]=origin(models[owner],host,pose(models[owner],host.action))
  const bindings=grips.map(grip=>track(grip,t))
  for (const {actor,side,wrap=false,reach=1,dx=0,dy=0} of bindings) {
    const receiver=players[actor], m=models[actor], a=receiver.action
    const before=pose(m,a)
    const [u,v]=origin(m,receiver,before), k=host.scale/receiver.scale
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
    const target=a.hands[side]=reachGrip(m,side,hand,rest,reach,side*2.72)
    const others=bindings.filter(g=>g.actor!==actor)
    if (others.length) {
      const root=before.limbs.find(l=>l.side===side).arm.root
      // Withdraw the upper hand sideways before lowering it past a second
      // grip. Ease back to rest after the hands have passed each other.
      if (reach>0 && reach<1) {
        const lower=Math.max(...others.map(g=>ramp(((g.dy??0)-dy)*k/m.fore,0,.2)*(g.reach??1)))
        const arc=lower*(1-reach**9)*ramp(reach,0,.42)
        target.at=plus(target.at,orient(-yaw).rotate([-side*.35*m.fore*arc,-.09*m.fore*arc,0]))
      }
      target.pole=handoffPole(m,side,root,target,yaw)
      // A shared prop in front of the body should keep the entire reaching
      // arm visible when the elbow crosses the torso depth during transfer.
      if (!wrap && point[2]>0) {
        a.contactPlanes??={}
        a.contactPlanes[side]??={depth:0}
      }
    }
    if (wrap) {
      a.contactPlanes??={}
      a.contactPlanes[side]={depth:item.z*k,wrap:true}
    }
  }
}

export function sampler(data,rows=[],inspect) {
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
    const held=poseFrame(frame,firstFrame(clip.start),clip.cadence)
    const actorTime=held/data.fps, t=actorTime-clip.start
    const camera={x:w/2,y:h/2,zoom:1,...track(clip.camera??{},time-clip.start)}
    if (!(camera.zoom>0)) throw Error('Camera zoom must be positive')
    const players=Object.create(null)
    for (const p of clip.players) {
      let {x,y,scale,action,sample}=samplePlayer(p,t,actorTime)
      if (p.locked) x=p.locked[held-p.first]
      if (p.views) action.view=p.views[held-p.first]
      if (p.follow) {
        action.follow=p.follow[held-p.first]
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
    // Solve shared props first so both participants use identical hard constraints.
    for (const p of clip.players) {
      if (!p.performance) continue
      const player=players[p.actor], m=models[p.actor], a=player.action
      const cue={kind:a.move??(p.action==='climb'?'stairs':p.action??'react'),
        time:t,duration:clip.end-clip.start,down:p.options?.down,
        load:p.weight??objects[p.target]?.mass,...p.performance}
      if (cue.kind==='dialogue') {
        const row=rows.find(r=>!r.offscreen && r.t<=actorTime && actorTime<r.t+r.d)
        if (!row) continue
        cue.kind=p.speaker===row.r?'speak':'listen'
        cue.time=actorTime-row.t
        cue.duration=row.d
        cue.beats??=row.subs?.length?row.subs.flatMap(([start])=>[start+.18,start+.7]):undefined
      }
      const load=player.items.find(item=>item.up!=null)
      if (load) {
        const obj=objects[load.id]
        if (obj.height && obj.width) {
          const r=Math.min(obj.width,obj.height/2)
          cue.colliders=[{a:[load.x,load.y-obj.height+r,load.depth],b:[load.x,load.y-r,load.depth],r}]
        }
      }
      const next=perform(m,a,cue)
      if (load && objects[load.id].height) {
        const obj=objects[load.id]
        const ceiling=load.y-obj.height-(obj.shoulderGap??0)
        if (pose(m,next).limbs.some(l=>l.arm.root[1]>ceiling+1e-6)) {
          player.action={...a,face:next.face,look:next.look,follow:next.follow}
          continue
        }
      }
      player.action=next
    }
    gaze(cast,rows,actorTime)
    for (const a of cast) solve(models[a.actor],a,objects,inspect)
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
