import {launch,range,ease,random} from "./math.mjs";
import {canvas,rect,text,path,glow,disk,tau,gradient} from "./art.mjs";

function ball(c,x,y,angle,orange){
  c.save();c.translate(x,y);
  const g=c.createRadialGradient(-25,-30,3,0,1,65);
  const shades=orange?["#fff8bf","#ffa63e","#ec5718","#6e1a15"]:["#eaffff","#5af7db","#118faa","#092446"];
  shades.forEach((color,i)=>g.addColorStop(i/3,color));
  disk(c,0,0,65,g);c.rotate(angle);
  c.beginPath();c.arc(0,0,65,0,tau);c.clip();
  c.strokeStyle="#11152ada";c.lineWidth=5;
  c.beginPath();c.moveTo(-68,-8);c.bezierCurveTo(-24,10,28,13,69,0);
  c.moveTo(6,-66);c.bezierCurveTo(-12,-27,-10,30,2,69);
  for(const s of [-1,1]){c.moveTo(s*26,-62);c.bezierCurveTo(s*72,-21,s*9,16,s*47,54)}
  c.stroke();
  c.fillStyle="#260d1e32";
  for(let i=-64;i<65;i+=6)for(let j=-64;j<65;j+=6)c.fillRect(i,j,2,2);
  c.restore();
}
function arena(){
  const bg=canvas(1080,1920),c=bg.getContext("2d"),r=random(29);
  rect(c,0,0,1080,1920,gradient(c,0,1770,"#091932","#213f62","#101c36","#2d2635"));
  glow(c,120,600,630,"#2edddd32");glow(c,975,604,600,"#ff733927");
  for(let row=0;row<9;row++){
    rect(c,0,1040+row*32,1080,30,"#06132b62");
    for(let x=0;x<1080;x+=18)disk(c,x,1050+row*32+r()*9,5+r()*4,["#a2def75e","#ff905b73","#1f2942"][Math.floor(r()*3)]);
  }
  for(const x of [0,540,1080]){
    glow(c,x,536,227,"#b3e6fc55");
    for(let i=-3;i<=3;i++)for(let j=0;j<2;j++)disk(c,x+i*19,525+j*17,5,"#f8fbff");
  }
  rect(c,0,1300,1080,620,gradient(c,1300,1810,"#d98852","#ffe1a4","#ab5437"));
  for(let i=-28;i<29;i++)path(c,[[540+i*27,1300],[540+i*120,1920]],"#41132466",2);
  for(let i=1;i<12;i++)rect(c,0,1300+i*i*6,1080,2,"#5b1f1855");
  c.strokeStyle="#fff1d5";c.lineWidth=7;c.beginPath();c.ellipse(540,1528,440,160,0,0,tau);c.stroke();
  rect(c,536,402,8,1100,"#ffffff44");
  return bg;
}
export function build(s,duration){
  if(s.cases?.length!==2)throw Error("Two gravity cases required");
  const cases=s.cases.map(a=>({...launch(s.speed,a.gravity),label:a.label}));
  const max=Math.max(...cases.map(a=>a.height)),scale=580/max,bg=arena();
  const rate=range(s.rate??1,.01,10),start=range(s.start??0,0,duration);
  const unit="m";
  return (c,f)=>{
    const t=Math.max(0,f.seconds-start)*rate;
    c.drawImage(bg,0,0);
    rect(c,0,1460,1080,235,gradient(c,1460,1695,"#09152a00","#09152ad9","#09152a"));
    cases.forEach((m,j)=>{
      const sign=j?1:-1,x=540+sign*254,accent=j?"#ffb85e":"#72ffe1";
      const h=m.at(t),y=1314-scale*h;
      text(c,m.label,x,432,50,accent,448);
      const tickX=x+sign*187;
      for(let i=0;i<=10;i++)rect(c,tickX,1314-58*i,i%5?13:30,3,"#ffffff75");
      c.save();c.setLineDash([7,12]);path(c,[[x+100,1314],[x+100,1314-scale*m.height]],accent,4);c.restore();
      const target=1314-scale*m.height;
      if(t>=m.peak){
        path(c,[[x-125,target],[x+125,target]],accent,4);
        rect(c,x-125,target-158,250,80,"#06182cdd",22);
        text(c,m.height.toFixed(2)+" "+unit,x,target-118,45,accent,228);
      }
      c.save();c.translate(x,1387);c.scale(1,.16);glow(c,0,0,145+55*h/max,"#1a0c20cd");c.restore();
      for(let n=10;n>0;n--){
        if(t>n*.027&&t<m.duration+.27){
          c.globalAlpha=.21*(1-n/11);disk(c,x,1314-m.at(t-n*.027)*scale,62-n*3,accent);
        }
      }
      c.globalAlpha=1;
      ball(c,x,y,Math.min(m.duration,t)*3.7+sign*.28,j);
      const impact=ease((t-m.duration)/.32);
      if(impact>0&&impact<1){
        c.globalAlpha=1-impact;c.strokeStyle="#fff";c.lineWidth=7;c.beginPath();c.ellipse(x,1380,168*impact,29*impact,0,0,tau);c.stroke();c.globalAlpha=1;
      }
      rect(c,x-106,1406,212,68,"#081b30df",19);
      text(c,Math.min(t,m.duration).toFixed(2)+" s",x,1442,42,"#fff",320);
    });
  };
}
