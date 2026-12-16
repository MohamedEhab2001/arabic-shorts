// Portrait coordinates in pixels, seconds, and relative mass. Absolute-time sampling.
const DT=1/240, bounds=[80,1000,490,1390];
function scalar(v,min,max) {
  if(!Number.isFinite(v)||v<min||v>max)throw Error("Physics parameter outside supported range");
  return v;
}

function collide(a,b,restitution) {
  const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y),depth=a.r+b.r-d;
  if(depth<=0)return;
  const nx=d?x/d:1, ny=d?y/d:0, weight=1/a.mass+1/b.mass;
  const approach=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
  const impulse=-(1+restitution)*Math.min(0,approach)/weight;
  for(const [body,sign] of [[a,-1],[b,1]]) {
    const k=sign/body.mass;
    body.x+=nx*k*depth/weight; body.y+=ny*k*depth/weight;
    body.vx+=nx*k*impulse; body.vy+=ny*k*impulse;
  }
}

function wall(body,axis,lo,hi,e) {
  const key="v"+axis;
  if(body[axis]<lo+body.r) {
    body[axis]=lo+body.r;
    if(body[key]<0)body[key]*=-e;
  }
  if(body[axis]>hi-body.r) {
    body[axis]=hi-body.r;
    if(body[key]>0)body[key]*=-e;
  }
}

export function simulation(spec,duration) {
  scalar(duration,0,60);
  const gravity=scalar(spec.gravity??980,-3000,3000);
  const e=scalar(spec.restitution??.8,0,1);
  if(!Array.isArray(spec.bodies)||!spec.bodies.length||spec.bodies.length>12)throw Error("Expected 1–12 discs");
  const bodies=spec.bodies.map(b=>{
    const r=scalar(b.r,16,160);
    const color=b.color??"#148582";
    if(!/^#[0-9a-f]{6}$/i.test(color))throw Error("Invalid disc color");
    return {r,color,mass:scalar(b.mass??1,.1,100),
      x:scalar(b.x,bounds[0]+r,bounds[1]-r),y:scalar(b.y,bounds[2]+r,bounds[3]-r),
      vx:scalar(b.vx??0,-1800,1800),vy:scalar(b.vy??0,-1800,1800)};
  });
  for(let i=0;i<bodies.length;i++)for(const b of bodies.slice(i+1)){
    const a=bodies[i];
    if(Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r)throw Error("Overlapping start");
  }
  const snapshots=[];
  const capture=()=>snapshots.push(bodies.map(b=>({...b})));
  capture();
  function step(){
    for(const b of bodies) {
      b.y+=b.vy*DT+.5*gravity*DT*DT; b.vy+=gravity*DT; b.x+=b.vx*DT;
    }
    for(let pass=0;pass<4;pass++){
      for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++)collide(bodies[i],bodies[j],e);
      for(const b of bodies) {
        wall(b,"x",bounds[0],bounds[1],e);
        wall(b,"y",bounds[2],bounds[3],e);
        if(Math.hypot(b.vx,b.vy)*DT>12)throw Error("Reduce velocity or mass ratio");
      }
    }
    capture();
  }
  return time=>{
    const idx=Math.round(Math.max(0,Math.min(time,duration))/DT);
    while(snapshots.length<=idx)step();
    return snapshots[idx].map(b=>({...b}));
  };
}
