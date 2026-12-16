import {sample} from "../../sdk/motion.mjs";

function strip(c,x,y,w,h,color,seed) {
  c.fillStyle=color;
  c.beginPath();
  c.moveTo(x,y);
  for(let i=0;i<=80;i++) c.lineTo(x+i*w/80,y+Math.sin(i*23+seed)*4);
  for(let i=80;i>=0;i--) c.lineTo(x+i*w/80,y+h+Math.cos(i*7+seed)*5);
  c.closePath(); c.fill();
}

function press(c,f) {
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

function label(c,text,y,size,width,ink="#172e3c",font="Cairo"){
  c.fillStyle=ink;
  c.font="800 "+size+"px "+font;
  c.fillText(text,540,y,width);
}

function folder(c,d,t){
  c.fillStyle="#c9b698";c.fillRect(0,0,1080,1920);
  c.save();
  c.translate(540,900+sample([[0,180],[.38,0]],t));
  c.rotate(.07-.035*t);
  c.fillStyle="#9b643f";c.fillRect(-437,-502,874,1038);
  c.fillStyle="#f0c06f";c.fillRect(-433,-560,356,70);c.fillRect(-433,-500,866,1028);
  c.rotate(-.08);
  c.shadowColor="#311a0e55";c.shadowBlur=32;c.shadowOffsetY=14;
  c.fillStyle="#fff9e8";c.fillRect(-390,-467,780,927);c.shadowColor="transparent";
  c.translate(-540,0);
  c.fillStyle="#bf452d";c.fillRect(210,-373,660,8);
  for(let i=0;i<6;i++) {
    c.fillStyle="#24364126";c.fillRect(216,88+i*34,i===5?386:648,7);
  }
  label(c,d.date,-409,34,640);
  label(c,d.title,-225,74,685,"#12334a","Alexandria");
  const w=660*sample([[0,0],[.24,0],[.7,1]],t);
  if(w)strip(c,870-w,-79,w,104,"#ffcc6e",4);
  label(c,d.fact,-26,57,651);
  label(c,d.source,366,32,670);
  c.restore();
  label(c,d.disclosure,270,34,860);
}

function milestones(c,d,t){
  if(!Array.isArray(d.events)||d.events.length<2||d.events.length>4)throw Error("Invalid timeline");
  c.fillStyle="#102c36";c.fillRect(0,0,1080,1920);
  label(c,d.disclosure,244,32,880,"#d8ecec");
  label(c,d.title,361,68,865,"#faf0ce","Alexandria");
  const stride=752/(d.events.length-1);
  c.fillStyle="#497376";c.fillRect(926,540,5,752);
  c.fillStyle="#eabb62";c.fillRect(926,540,5,752*Math.min(1,t/.78));
  d.events.forEach(({date,fact,source},i)=>{
    if(![date,fact,source].every(s=>typeof s==="string"&&s.trim()))throw Error("Missing source or event");
    const y=540+i*stride, u=Math.max(0,Math.min(1,(t-.78*i/(d.events.length-1))/.18));
    c.save(); c.globalAlpha=.33+.67*u;
    c.fillStyle="#70c5bb"; c.beginPath();c.arc(929,y,11+7*u,0,2*Math.PI);c.fill();
    c.translate(-46+28*(1-u),y);
    label(c,date,-47,36,722,"#eabb62");
    label(c,fact,14,53,731,"#fff4db");
    label(c,source,77,30,718,"#c2e4df");
    c.restore();
  });
  label(c,d.source,1413,29,834,"#c2e4df");
}

export function paper(c,f){
  const d=f.scene.paper;
  if(!d||!["title","fact","source"].every(k=>typeof d[k]==="string"&&d[k].trim()))
    throw Error("Missing source, title or fact");
  if(!d.layout||d.layout==="press")return press(c,f);
  if(!d.disclosure?.trim()||!d.date?.trim())throw Error("Missing disclosure or date");
  c.textAlign="center";c.textBaseline="middle";
  const t=f.thumbnail?1:f.progress;
  if(d.layout==="timeline")return milestones(c,d,t);
  if(d.layout==="file")return folder(c,d,t);
  throw Error("Invalid paper layout");
}
