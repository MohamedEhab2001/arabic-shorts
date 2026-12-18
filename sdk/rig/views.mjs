import {orient,wrap} from '../kinematics/integrity.mjs'

const views=['front','front34','side','back34','back']

// Precompute stateful selection in time order, then expose random access.
export function angleTrack(samples, margin=4) {
  if (!(margin>=0 && margin<22.5)) throw RangeError('Invalid view margin')
  let index, prior
  return samples.map(degrees=>{
    if (!Number.isFinite(degrees)) throw RangeError('Invalid yaw')
    const yaw=wrap(degrees), a=Math.abs(yaw)
    if (index===undefined || Math.abs(a-45*index)>22.5+margin) index=Math.round(a/45)
    const view={name:views[index],left:index>0&&index<4&&yaw<0}
    const change=prior && (prior.name!==view.name || prior.left!==view.left)
    const result=change?{...view,previous:prior}:view
    prior=view
    return result
  })
}

export function bakeViews(actions) {
  const directions=actions.map(({yaw=0,look=yaw})=>orient(yaw,look))
  const body=angleTrack(directions.map(d=>d.yaw))
  const head=angleTrack(directions.map(d=>d.head))
  return body.map((view,i)=>({...view,head:head[i]}))
}
