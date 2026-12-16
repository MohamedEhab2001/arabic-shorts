import {sample} from "../../sdk/motion.mjs";

function strip(c,x,y,w,h,color,seed) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(x,y);
  for(let i=0;i<=80;i++) c.lineTo(x+i*w/80,y+Math.sin(i*23+seed)*4);
  for(let i=80;i>=0;i--) c.lineTo(x+i*w/80,y+h+Math.cos(i*7+seed)*5);
  c.closePath(); c.fill();
}

export function paper(c,f) {
  const d=f.scene.paper;
  if(!d?.source || !d.title || !d.fact) throw Error("Incomplete document");
  const t=f.thumbnail ? 1 : f.progress;
  const rise=sample([[0,160],[.25,-8],[.36,0]],t);
  const accent=f.brand.accent||"#bc452f";
  c.fillStyle="#ede5d4";c.fillRect(0,0,1080,1920);
  for(let j=0;j<12000;j++){
    c.fillStyle=j%2?"#55350912":"#fff9e860";
    c.fillRect(j*1331%1080,j*j*7%1919,3,2);
  }
  c.save();
  c.translate(540,905+rise);
  c.rotate(-.046+.025*t);
  c.shadowColor="#38271855";c.shadowBlur=42;c.shadowOffsetY=25;
  strip(c,-438,-501,876,1002,"#fffaf0",1);
  c.shadowColor="transparent";
  c.textAlign="center";c.textBaseline="middle";
  c.fillStyle="#182d35";
  c.font="800 34px Cairo";
  c.fillText(d.date||"◆",0,-410,710);
  c.fillRect(-370,-350,740,8);
  c.font="900 92px Alexandria";c.fillText(d.title,0,-216,752);
  c.fillRect(-368,-102,736,2);
  for(let i=0;i<7;i++) {
    c.fillStyle="#24394528";
    for(const x of [-358,22]) c.fillRect(x,150+i*20,i===6?254:336,6);
  }
  const reveal=sample([[0,0],[.26,0],[.61,1]],t);
  if(reveal) strip(c,380-760*reveal,-40,760*reveal,112,"#f4ce50",2);
  c.fillStyle="#172935"; c.font="800 64px Cairo"; c.fillText(d.fact,0,12,710);
  c.fillStyle=accent;c.fillRect(-363,341,726,5);
  c.fillStyle="#233841";c.font="700 33px Cairo";
  c.fillText(d.source,0,404,730);
  c.restore();
  c.fillStyle="#1a3540"; c.font="700 33px Cairo";c.textAlign="center";
  c.fillText(d.disclosure||"رسم توضيحي",540,305,850);
}
