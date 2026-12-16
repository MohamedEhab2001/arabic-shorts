import {elbow,sample} from "../../sdk/motion.mjs";

function stroke(c,points,color,width) {
  c.beginPath();
  points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.strokeStyle=color;c.lineWidth=width;c.lineCap="round";c.lineJoin="round";c.stroke();
}
function disk(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
}

function optics(c,f) {
  const lens=540, axis=930, height=145, focus=105;
  const object=sample([[0,365],[.7,175],[1,175]],f.progress);
  const image=focus*object/(object-focus);
  const tip=[lens-object,axis-height], end=[lens+image,axis+height*image/object];
  const ink="#16314a";
  stroke(c,[[83,axis],[992,axis]],ink,4);
  c.beginPath();c.ellipse(lens,axis,30,355,0,0,2*Math.PI);
  c.fillStyle="#60caca77";c.fill();c.stroke();
  for(const x of [lens-focus,lens+focus]) disk(c,x,axis,10,ink);
  for(const [x,y] of [tip,end]) {
    stroke(c,[[x,axis],[x,y]],ink,13);
    disk(c,x,y,18,ink);
  }
  stroke(c,[tip,[lens,tip[1]],end],"#bd4519",6);
  stroke(c,[tip,[lens,axis],end],"#017a74",6);
}

function lift(c,f) {
  const ink="#162f45", accent=f.brand.accent||"#de5a2e";
  const p=f.progress, rise=sample([[0,0],[.2,0],[.56,1],[.77,1],[1,0]],p);
  const shoulder=[419,800], hand=[696-80*rise,988-302*rise];
  const joint=elbow(shoulder,hand,194,191,1);
  c.fillStyle="#d7e9dc"; c.fillRect(0,1300,1080,620);
  c.fillStyle="#b07048"; c.fillRect(584,1060,496,56);c.fillRect(871,1110,52,221);
  stroke(c,[[252,1310],[331,1100],[410,998],[490,1110],[550,1310]],ink,38);
  stroke(c,[[412,1000],shoulder,[311,920],[340,990]],ink,36);
  disk(c,401,670,121,ink);disk(c,401,670,108,"#ffd196");
  const eyeY=666+12*(1-rise);
  for(const x of [425,474]) disk(c,x,eyeY,10,ink);
  c.beginPath();c.arc(447,699,18,0,Math.PI);c.strokeStyle=ink;c.lineWidth=7;c.stroke();
  stroke(c,[shoulder,joint,hand],ink,34);
  const [x,y]=hand;
  c.fillStyle=accent;c.beginPath();c.roundRect(x,y-78,109,150,22);c.fill();
  stroke(c,[[x,y-37],[x-40,y-37],[x-40,y+29],[x,y+29]],accent,16);
  disk(c,x-12,y,29,ink);
}

export function figure(c,f) {
  c.fillStyle="#fff5e2";c.fillRect(0,0,1080,1920);
  if(f.scene.diagram==="lens") optics(c,f);
  else if(f.scene.diagram==="lift" || !f.scene.diagram) lift(c,f);
  else throw Error("Unknown demonstration");
  c.textAlign="center";c.font="900 74px Alexandria";c.fillStyle="#132f42";
  c.fillText(f.scene.headline||"",540,397,860);
}
