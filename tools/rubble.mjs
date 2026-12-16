// Offline dry, unbonded masonry. Z-up, metres. No mesh fracture.
import {createRequire} from 'node:module';
import {readFileSync, writeFileSync} from 'node:fs';
const R = createRequire(import.meta.url)('@dimforge/rapier3d-compat');
await R.init();
const job = JSON.parse(readFileSync('job.json'));
const world = new R.World({x:0, y:0, z:-9.81});
world.timestep = 1/120;
world.createCollider(R.ColliderDesc.cuboid(20,20,.1).setTranslation(0,0,-.1));
const bodies = [];
function add(x,y,z,shape) {
  const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,z));
  world.createCollider(shape, body);
  bodies.push(body);
  return body;
}
const sphere = add(0,-3,1.45,R.ColliderDesc.ball(.55).setDensity(3));
sphere.setLinvel({x:0,y:job.speed,z:0},true);
sphere.enableCcd(true);
for(let row=0; row<10; row++) {
  for(let column=0; column<10; column++) {
    add((column-4.5)*.6,0,.16+row*.321,R.ColliderDesc.cuboid(.295,.29,.16));
  }
}
const frames = [];
for(let frame=0; frame<job.frames; frame++) {
  frames.push(bodies.map(body=>{
    const {x,y,z}=body.translation(), q=body.rotation();
    return [x,y,z,q.x,q.y,q.z,q.w];
  }));
  for(let i=0;i<5;i++) world.step();
}
writeFileSync('tracks.json',JSON.stringify(frames));
world.free();
