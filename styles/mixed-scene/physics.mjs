import {simulation} from "../../sdk/physics.mjs";

export function preparePhysics(state){
  state.simulations=new Map();
  for(const s of state.timeline.scenes)if(s.mode==="physics"){
    state.simulations.set(s,simulation(s.physics,s.end-s.start));
  }
}

export function physics(c,f){
  const sample=f.simulations.get(f.scene);
  c.fillStyle="#112438";c.fillRect(0,0,1080,1920);
  c.fillStyle="#1b3549";c.beginPath();c.roundRect(80,490,920,900,26);c.fill();
  c.strokeStyle="#355468"; c.lineWidth=2;
  for(let i=1;i<9;i++){
    c.beginPath();c.moveTo(80,490+i*100);c.lineTo(1000,490+i*100);c.stroke();
    c.beginPath();c.moveTo(90+i*100,490);c.lineTo(90+i*100,1390);c.stroke();
  }
  const t=Math.max(0,f.seconds);
  for(let i=8;i>0;i--){
    c.globalAlpha=.45-i*.05;
    for(const b of sample(t-i*.04)){
      c.fillStyle=b.color;c.beginPath();c.arc(b.x,b.y,10-i,0,Math.PI*2);c.fill();
    }
  }
  c.globalAlpha=1;
  for(const b of sample(t)){
    const g=c.createRadialGradient(b.x-.4*b.r,b.y-.45*b.r,0,b.x,b.y,b.r);
    g.addColorStop(0,"#ffffff");g.addColorStop(.52,b.color);g.addColorStop(1,b.color+"99");
    c.fillStyle=g;c.beginPath();c.arc(b.x,b.y,b.r,0,Math.PI*2);c.fill();
    if(f.scene.physics.vectors&&Math.hypot(b.vx,b.vy)>10){
      c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.vy,b.vx));
      const end=b.r+Math.min(140,.17*Math.hypot(b.vx,b.vy));
      c.lineWidth=6;c.strokeStyle="#fff7d8";c.beginPath();c.moveTo(b.r,0);c.lineTo(end,0);
      c.lineTo(end-12,10);c.moveTo(end,0);c.lineTo(end-12,-10);c.stroke();c.restore();
    }
  }
  c.textAlign="center";c.font="900 72px Alexandria";c.fillStyle="#fff8dd";
  c.fillText(f.scene.headline||"",540,380,900);
}
