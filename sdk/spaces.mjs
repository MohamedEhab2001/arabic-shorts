import {solve,projectBend} from './grip.mjs';

// 2D rigid transforms [x,y,radians]. Scale belongs to the asset binding.
export function compose(parent,local) {
  if (![parent,local].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))
    throw Error('Invalid planar transform');
  const [x,y,r]=parent, [u,v,t]=local;
  const c=Math.cos(r), s=Math.sin(r);
  return [x+c*u-s*v,y+s*u+c*v,r+t];
}
export function relative(parent,world) {
  const [x,y,r]=parent;
  return compose([0,0,-r],compose([-x,-y,0],world));
}

// Resolve offsets at each handover, independent of the frame request order.
export function attachment(initial,local,changes) {
  let previous={at:-Infinity,parent:initial,local};
  const events=[previous];
  for (const {at,parent} of changes) {
    if (!Number.isFinite(at) || at<=previous.at) throw Error('Invalid switch time');
    const world=compose(previous.parent(at),previous.local);
    previous={at,parent,local:relative(parent(at),world)};
    events.push(previous);
  }
  return t=>{
    if (!Number.isFinite(t)) throw Error('Invalid sample');
    const event=events.findLast(event=>t>=event.at);
    return compose(event.parent(t),event.local);
  };
}

export function matchArm({root,rest,target,lengths,side=1,weight=1,projection=1}) {
  if (![weight,projection].every(Number.isFinite) || weight<0 || weight>1 ||
      Math.abs(side)!==1 || lengths.length!==2) throw Error('Invalid arm');
  const goal=rest.map((v,i)=>v+weight*(target[i]-v));
  return projectBend(root,solve(root,goal,...lengths,side),projection);
}
