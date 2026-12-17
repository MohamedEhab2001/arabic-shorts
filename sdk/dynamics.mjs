// Fixed-step position based dynamics in rig coordinates (+Y down).
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function finite(v) {
  if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite)) throw Error('Expected XYZ');
  return v;
}
export class World {
  constructor({gravity=[0,1800,0],floor=Infinity,iterations=8,hz=90}={}) {
    if(!Number.isInteger(iterations)||iterations<1||iterations>48||!(hz>=30&&hz<=480)) throw Error('Invalid solver settings');
    this.dt=1/hz; this.iterations=iterations; this.gravity=finite(gravity);
    this.floor=floor; this.nodes=[]; this.links=[]; this.collisions=[];
  }
  point(position,mass=1,radius=0) {
    if(!Number.isFinite(mass)||mass<0||!Number.isFinite(radius)||radius<0)throw Error('Invalid particle');
    const p={x:finite(position).slice(),prev:position.slice(),w:mass===0?0:1/mass,radius,force:[0,0,0]};
    this.nodes.push(p);
    return p;
  }
  link(a,b,length,compliance=0) {
    const rest=length??Math.hypot(...a.x.map((v,i)=>v-b.x[i]));
    if(!Number.isFinite(rest)||rest<0||!Number.isFinite(compliance)||compliance<0)throw Error('Invalid constraint');
    const link={a,b,rest,alpha:compliance/(this.dt*this.dt),lambda:0};
    this.links.push(link);
    return link;
  }
  drive(node,target,compliance) {
    const pin=this.point(target,0);
    this.link(node,pin,0,compliance);
    return pin;
  }
  // One-way contact for lightweight fabric against articulated capsules.
  exclude(nodes,a,b,radius) {
    this.collisions.push({nodes,a,b,radius});
  }
  step(drag=.02) {
    if(!(drag>=0&&drag<1))throw Error('Invalid damping');
    const dt2=this.dt*this.dt;
    for(const p of this.nodes) if(p.w){
      for(let j=0;j<3;j++){
        const v=p.x[j];
        p.x[j]+=(1-drag)*(v-p.prev[j])+dt2*(this.gravity[j]+p.w*p.force[j]);
        p.prev[j]=v;
        p.force[j]=0;
      }
    }
    for(const edge of this.links)edge.lambda=0;
    for(let i=0;i<this.iterations;i++){
      for(const e of this.links){
        const {a,b,alpha,rest}=e;
        const dx=a.x[0]-b.x[0],dy=a.x[1]-b.x[1],dz=a.x[2]-b.x[2];
        const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
        if(d<1e-8||a.w+b.w===0)continue;
        const delta=(rest-d-alpha*e.lambda)/(a.w+b.w+alpha);
        e.lambda+=delta;
        const u=a.w*delta/d,v=b.w*delta/d;
        a.x[0]+=u*dx;a.x[1]+=u*dy;a.x[2]+=u*dz;
        b.x[0]-=v*dx;b.x[1]-=v*dy;b.x[2]-=v*dz;
      }
      for(const {nodes,a,b,radius} of this.collisions){
        const x=b.x[0]-a.x[0],y=b.x[1]-a.x[1],z=b.x[2]-a.x[2];
        const l=x*x+y*y+z*z||1;
        for(const p of nodes)if(p.w){
          const u=p.x[0]-a.x[0],v=p.x[1]-a.x[1],w=p.x[2]-a.x[2];
          const t=clamp((u*x+v*y+w*z)/l,0,1);
          const dx=u-t*x,dy=v-t*y,dz=w-t*z,r=radius+p.radius;
          const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);
          if(dist<1e-8)p.x[2]+=r;
          else if(dist<r){
            const k=r/dist-1;
            p.x[0]+=dx*k;p.x[1]+=dy*k;p.x[2]+=dz*k;
          }
        }
      }
      if(this.floor!==Infinity)for(const p of this.nodes)if(p.w)
        p.x[1]=Math.min(this.floor-p.radius,p.x[1]);
    }
  }
}

// Material coordinates stay fixed across subdivisions. Pin selected edges to bones.
export function fabric(world,{cols,rows,position,pinned,mass=.25,stretch=1e-6,shear=5e-6,bend=.0003}){
  if(![cols,rows].every(n=>Number.isInteger(n)&&n>=2&&n<=128))throw Error('Invalid cloth topology');
  const mesh=[],anchors=[];
  const at=(i,j)=>mesh[j*cols+i];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const u=i/(cols-1),v=j/(rows-1);
    const node=world.point(position(u,v),pinned(u,v)?0:mass,1);
    mesh.push(node);
    if(!node.w)anchors.push({node,u,v});
    if(i)world.link(node,at(i-1,j),null,stretch);
    if(j)world.link(node,at(i,j-1),null,stretch);
    if(i&&j){
      world.link(node,at(i-1,j-1),null,shear);
      world.link(at(i-1,j),at(i,j-1),null,shear);
    }
    if(i>1)world.link(node,at(i-2,j),null,bend);
    if(j>1)world.link(node,at(i,j-2),null,bend);
  }
  return {mesh,cols,rows,at,attach(fn){for(const {node,u,v} of anchors)node.x=finite(fn(u,v));}};
}

// Poses specify each digit's base angle and relative joint flexion in radians.
export function digits(spec,poses) {
  if(spec.length!==5||poses.length!==5)throw Error('Expected five digits');
  return spec.map(({origin,lengths},i)=>{
    const angles=poses[i];
    if(lengths.length!==angles.length||!angles.every(Number.isFinite)||
       !lengths.every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid finger chain');
    let [x,y]=origin,angle=0;
    const chain=[[x,y]];
    for(let j=0;j<lengths.length;j++){
      angle+=angles[j];
      x+=lengths[j]*Math.cos(angle);y+=lengths[j]*Math.sin(angle);
      chain.push([x,y]);
    }
    return chain;
  });
}

// Spatial hashing for folds and adjacent garments, including inter-panel contact.
// Run after integration. Cell width is the minimum separation in rig units.
export function separate(nodes,width) {
  if(!(Number.isFinite(width)&&width>0))throw Error('Invalid separation');
  const cells=new Map();
  // Hash collisions are harmless: every candidate has a distance check.
  const key=(i,j,k)=>i*73856093 ^ j*19349663 ^ k*83492791;
  for(const p of nodes){
    const x=Math.floor(p.x[0]/width),y=Math.floor(p.x[1]/width),z=Math.floor(p.x[2]/width);
    for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++)for(let k=z-1;k<=z+1;k++){
      const bucket=cells.get(key(i,j,k));
      if(!bucket)continue;
      for(const q of bucket){
        const dx=p.x[0]-q.x[0],dy=p.x[1]-q.x[1],dz=p.x[2]-q.x[2];
        const d2=dx*dx+dy*dy+dz*dz,weight=p.w+q.w;
        if(!weight||d2>=width*width)continue;
        const dist=Math.sqrt(d2);
        const amount=(width-dist)/weight;
        for(let axis=0;axis<3;axis++){
          const n=dist?(p.x[axis]-q.x[axis])/dist:Number(axis===2);
          p.x[axis]+=n*p.w*amount;
          q.x[axis]-=n*q.w*amount;
        }
      }
    }
    const id=key(x,y,z);
    if(!cells.has(id))cells.set(id,[]);
    cells.get(id).push(p);
  }
}

// Shared articulated solver. Names, dimensions, drives and choreography come
// from the project. Hard targets model planted contacts, soft targets muscles.
export class ActiveRig {
  constructor(world) {
    this.world=world;
    this.nodes=Object.create(null);
    this.targets=new Map();
  }
  target(name,position,{mass=1,compliance=.00006,pinned=false}={}) {
    if(typeof name!=='string'||!name)throw Error('Invalid point name');
    if(!this.targets.has(name)){
      const p=this.world.point(position,pinned?0:mass);
      this.nodes[name]=p;
      this.targets.set(name,pinned?p:this.world.drive(p,position,compliance));
    }
    this.targets.get(name).x=finite(position).slice();
    return this.nodes[name];
  }
  connect(from,to,length,compliance=1e-5) {
    if(!this.nodes[from]||!this.nodes[to]||from===to)throw Error('Invalid bone');
    return this.world.link(this.nodes[from],this.nodes[to],length,compliance);
  }
  pose(origin=[0,0,0]) {
    finite(origin);
    return Object.fromEntries(Object.entries(this.nodes).map(([name,node])=>
      [name,node.x.map((v,i)=>v-origin[i])]));
  }
}

// Bake chronologically, sample by integer index. Seeking never re-integrates.
export function bakeMotion({frames,fps,substeps,warmup=0,step,snapshot}) {
  if(![frames,fps,substeps,warmup].every(Number.isSafeInteger)||
     frames<1||fps<1||substeps<1||warmup<0||frames*substeps+warmup>1e6)
    throw Error('Invalid motion bake');
  const hz=fps*substeps, track=[];
  for(let i=-warmup;i<frames*substeps;i++){
    const value=step(Math.max(0,i/hz),i);
    if(i>=0&&i%substeps===0)track.push(snapshot(value));
  }
  return track;
}
