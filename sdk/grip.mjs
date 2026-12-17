// Coordinates are design pixels, +y down. Normalized anchors refer to the
// projected bounding rectangle. A scene may supply a handle or override.
import {elbow} from './motion.mjs';

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
function dimensions(values) {
  if (!values.every(x => Number.isFinite(x) && x > 0)) throw Error('Invalid dimensions');
}

export function planGrip({width, height, depth, mass=1, handle, anchors, grip}, palm=54) {
  dimensions([width,height,depth,mass,palm]);
  const small = Math.min(width,height,depth);
  const kind = grip ?? (mass > 3 || width > 4*palm ? 'pair' : handle ? 'handle' :
    small < palm*.16 ? 'pinch' : width <= palm*.85 ? 'power' : 'support');
  const presets = new Map([
    ['pair', [[.04,.58],[.96,.58]]], ['pinch', [[.78,.87]]],
    ['power', [[.5,.68]]], ['support', [[.5,.98]]], ['handle', [handle]]
  ]);
  if (!presets.has(kind)) throw Error('Unknown grip');
  const points = anchors ?? presets.get(kind);
  if (!Array.isArray(points) || points.length !== presets.get(kind).length)
    throw Error('Wrong number of contacts');
  const offsets = points.map(p=>{
    if (!Array.isArray(p) || p.length!==2 || !p.every(x=>Number.isFinite(x)&&x>=0&&x<=1))
      throw Error('Invalid contact anchor');
    return [(p[0]-.5)*width,(p[1]-.5)*height];
  });
  return {kind, offsets, curl:clamp(1-small/(2*palm),.24,.92)};
}

// Preserve both segment lengths even for folded and unreachable targets.
export function solve(root, target, upper, lower, side=1) {
  dimensions([upper,lower]);
  if (![root,target].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))
    throw Error('Invalid joint');
  const dx=target[0]-root[0], dy=target[1]-root[1], d=Math.hypot(dx,dy);
  const length=clamp(d,Math.abs(upper-lower)+1e-6,upper+lower-1e-6);
  const end=[root[0]+length*(d ? dx/d : 0),root[1]+length*(d ? dy/d : 1)];
  return {end,joint:elbow(root,end,upper,lower,side),miss:Math.abs(length-d)};
}

export function contacts(plan, [x,y], angle=0) {
  if (![x,y,angle].every(Number.isFinite)) throw Error('Invalid pose');
  const c=Math.cos(angle), s=Math.sin(angle);
  return plan.offsets.map(([u,v])=>[x+u*c-v*s,y+u*s+v*c]);
}

// Rigid attachment. Reject a two-hand pose if either wrist cannot reach.
export function grasp(plan, pose, arms, tolerance=1) {
  const targets=contacts(plan,pose.center,pose.angle);
  if (arms.length!==targets.length) throw Error('Missing arm');
  const joints=arms.map(({root,upper,lower,side},i)=>solve(root,targets[i],upper,lower,side));
  return {joints,attached:joints.every(j=>j.miss<=tolerance)};
}

// Rotate the bend around the root-to-tip axis. Orthographic projection
// preserves both endpoints. Recover the out-of-plane component for checks.
export function projectBend(root, chain, fraction) {
  const [x,y]=root;
  const dx=chain.end[0]-x,dy=chain.end[1]-y;
  const d=Math.hypot(dx,dy);
  if(!d)return chain;
  const nx=-dy/d,ny=dx/d;
  const r=(chain.joint[0]-x)*nx+(chain.joint[1]-y)*ny;
  const cos=clamp(fraction,-1,1);
  const delta=r*(cos-1);
  return {...chain,joint:[chain.joint[0]+delta*nx,chain.joint[1]+delta*ny],
    depth:Math.abs(r)*Math.sqrt(1-cos*cos)};
}

// Solve in a local 3D frame, then project. The extra depth lets a wrist
// pass in front of the shoulder without inverting or pinning the elbow.
export function carry(root,target,upper,lower,side,weight=1) {
  const chain=solve(root,target,upper,lower,side);
  const dx=chain.end[0]-root[0],dy=chain.end[1]-root[1];
  const span=Math.hypot(dx,dy),limit=upper+lower;
  if(span<1e-6)return chain;
  const wristDepth=weight*Math.min(.43*limit,.8*Math.sqrt(Math.max(0,limit*limit-span*span)));
  const d=Math.hypot(span,wristDepth);
  const ux=dx/d,uy=dy/d,uz=wristDepth/d;
  // Blend the relaxed arm pole into a downward, slightly outward pole.
  const px=side*((1-weight)*dy/span+weight*.35);
  const py=weight-(1-weight)*side*dx/span;
  const dot=px*ux+py*uy;
  const nx=px-dot*ux,ny=py-dot*uy,nz=-dot*uz;
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  const height=Math.sqrt(Math.max(0,upper*upper-along*along));
  const scale=height/Math.max(1e-9,Math.hypot(nx,ny,nz));
  return {...chain, joint:[root[0]+ux*along+nx*scale,root[1]+uy*along+ny*scale],
    depth:uz*along+nz*scale,wristDepth};
}
