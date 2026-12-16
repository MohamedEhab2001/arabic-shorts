import {reservoir,ease,range,random,debris,ballistic,clamp} from "./math.mjs";
import {canvas,rect,text,path,glow,disk,gradient,tau} from "./art.mjs";
const width=1680,floor=1330;
const {sin,cos,abs,PI}=Math;
function landscape(r){
  const bg=canvas(width,1920),c=bg.getContext("2d");
  rect(c,0,0,width,1920,gradient(c,50,1210,"#193159","#605488","#db7680","#ffbf81","#ffefaa"));
  glow(c,915,639,480,"#ffc764ad");disk(c,915,639,129,"#fff3ba");
  for(let i=0;i<42;i++){
    const x=r()*width,y=395+r()*395,w=45+245*r();
    path(c,[[x-w,y],[x,y-3],[x+w*.17,y-13],[x+w*.57,y-16],[x+w,y+2]],"#fff0c333");
  }
  for(let i=0;i<4;i++){
    const base=786+i*118;
    const pts=Array.from({length:122},(_,j)=>[j*14,base-105*cos(.093*j+i*2)-54*sin(.21*j+2*i)-r()*26]);
    path(c,[[0,1600],...pts,[width,1600]],gradient(c,base-100,base+230,["#986079","#74496c","#443959","#242b47"][i],"#ffc695"));
    for(const [x,y] of pts){
      if(r()<.2)path(c,[[x,y],[x-32,y+45],[x+45,y+93]],"#ffdca427");
    }
  }
  for(let i=0;i<160;i++){
    const x=680+r()*1020,h=70+r()*226;
    rect(c,x,1170-h,16+r()*32,h,"#493d5fa1");
    rect(c,x,1170-h,4,h,"#ffb07365");
  }
  // Distant viaduct
  for(let i=0;i<8;i++){
    const x=390+i*95;
    rect(c,x,1025,16,323,"#35354d");
    c.beginPath();c.arc(x+55,1096,48,PI,tau);c.lineWidth=16;c.strokeStyle="#35354d";c.stroke();
  }
  rect(c,380,1025,810,28,"#232742");rect(c,380,1023,810,5,"#fca975");
  for(let layer=0;layer<3;layer++){
    let x=1080-layer*36;
    while(x<width){
      const w=43+r()*58,h=(1-layer*.22)*(145+r()*430);
      const top=floor-h;
      const wall=["#523e61","#343457","#1a2543"][layer];
      rect(c,x,top,w,h,wall);rect(c,x,top,w*.23,h,"#e27f65");
      rect(c,x-3,top,w+6,6,"#ffca7e");
      if(r()>.4){rect(c,x+w*.45,top-27,12,27,wall);rect(c,x+w*.5,top-58,2,35,wall);disk(c,x+w*.5,top-58,3,"#ffd699")}
      for(let y=top+17;y<floor;y+=21)for(let j=x+6;j<x+w-7;j+=14)
        rect(c,j,y,7,11,r()>.69?"#ffde8f":"#1423419a");
      x+=w+2+r()*19;
    }
  }
  rect(c,0,floor,width,460,gradient(c,floor,1690,"#504059","#131e37"));
  for(let j=0;j<550;j++){
    const x=r()*width,y=floor+3+r()*160;
    path(c,[[x,y],[x+r()*36,y-2],[x+3,y+r()*17]],"#10172955");
  }
  for(let x=0;x<width;x+=80){
    rect(c,x,floor-13,64,11,"#222338");rect(c,x,floor-13,64,2,"#ffa165");
  }
  return bg;
}
function barrier(c,x,top,t,parts){
  const height=floor-top;
  c.save();c.translate(x,top);
  const w=78,h=height/10;
  for(let i=0;i<10;i++)for(let j=0;j<3;j++){
    const a=parts[3*i+j],age=Math.max(0,t-a.start*.21);
    const [dx,dy]=ballistic((j-1)*w/3,(i+.5)*h,90+315*a.vx,-90-220*a.vy,1020,age);
    if(dy>height+50)continue;
    c.save();c.translate(dx,dy);c.rotate(age*a.spin*6);
    rect(c,-14,-h/2,28,h+1,j===2?"#b77d68":"#474458");
    rect(c,-14,-h/2,27,5,"#ffcc8a");rect(c,-14,-h/2,4,h,"#261f36a0");
    if(i%3===0&&j===1)rect(c,-9,-h/2+12,18,22,"#242739",2);
    c.restore();
  }
  if(t<.16){
    c.translate(0,Math.max(t,0)**2*1200);
    rect(c,-62,-12,124,20,"#272b43");
    for(let i=0;i<6;i++)rect(c,-57+i*20,-11,10,13,"#ffb450");
    rect(c,-41,-48,82,35,"#44364e");rect(c,-50,-55,100,9,"#ffcf7e");
    for(let i=0;i<4;i++)rect(c,-33+18*i,-40,12,15,"#ffb451");
    rect(c,3,-91,4,40,"#392e41");glow(c,5,-92,28,"#ff3324ce");disk(c,5,-92,6,"#fff1a5");
  }
  c.restore();
}
function spray(c,x,y,t,parts,amount){
  for(const a of parts){
    const age=(a.start+t*1.46)%1;
    const [px,py]=ballistic(x-130*a.x,y-7,270*a.vx,-(110+372*a.vy)*amount,865,age);
    if(py>y+11)continue;
    c.globalAlpha=(1-age)*amount;
    disk(c,px,py,2+8*a.size,"#e3fffc");
  }
  c.globalAlpha=1;
}
export function build(s,duration){
  const gate=range(s.gate??.3,.12,.7),left=range(s.left??1,.12,1.1),right=range(s.right??.07,.01,left-.05);
  const release=range(s.release??1,0,duration),rate=range(s.rate??1,.01,30);
  const sample=reservoir({left,right,gate}),scale=630/left;
  const end=(duration-release)*rate;
  if(end>30)throw Error("Water clock exceeds 30 model units");
  const wall=gate*width,r=random(s.seed??1),bg=landscape(r);
  const chunks=debris(72,30),foam=debris(371,460),lines=debris(356,560);
  return (c,f)=>{
    const time=f.seconds,age=time-release,t=Math.max(0,age)*rate,H=sample(t);
    let head=H.length-1;
    while(head>0&&H[head]<right+(left-right)*.105)head--;
    const front=width*head/H.length;
    const level=x=>{
      const q=clamp(x/width)*(H.length-1),i=Math.floor(q),a=q-i;
      return floor-scale*(H[i]*(1-a)+(H[i+1]??H[i])*a)+sin(x*.04-time*4)*4+sin(x*.016+time*2)*5;
    };
    const offset=(width-1080)*ease((f.progress-.13)/.78);
    const shake=age<0?0:Math.exp(-age*3)*13;
    rect(c,0,0,1080,1920,"#193159");
    c.save();c.translate(-offset+shake*sin(age*88),shake*cos(age*53));
    c.drawImage(bg,0,0);
    for(let j=0;j<8;j++){
      const x=665+j*47+time*28,y=570+43*sin(j*5+time*.54),wing=8*sin(5*time+j);
      path(c,[[x-13,y-wing],[x,y+4],[x+13,y-wing]],"#472d4a",3);
    }
    const points=Array.from({length:421},(_,i)=>[4*i,level(4*i)]);
    barrier(c,wall,floor-scale*left-68,age,chunks);
    c.save();
    path(c,[[0,floor],...points,[width,floor]],gradient(c,697,1340,"#58d6d9","#126b95","#103561","#0b203d"));
    c.clip();
    for(let i=0;i<5;i++){
      const wave=points.map(([x,y])=>[x,y+21+i*52+13*sin(x*.016+i-time*3)+6*sin(x*.051-time*6)]);
      path(c,[[0,floor],...wave,[width,floor]],i%2?"#075c8d65":"#082c554a");
    }
    for(const a of lines){
      const x=(a.x*width+time*(10+a.vx*27)+t*119)%width,y=level(x);
      const v=y+(floor-y)*a.y;
      if(a.vy<.5)rect(c,x,v,4+a.size*63,2,"#98f8ff54");
      else disk(c,x,v,1+a.size*2,"#dfecfc66");
    }
    for(let i=0;i<36;i++)path(c,points.map(([x,y])=>[x,y+7+i*.9+5*sin(x*.057-time*6+i*.1)]),"#8ff7ff11",3);
    c.restore();
    path(c,points,"#d9ffff",7);
    for(const a of foam){
      const x=(a.x*width+time*27+t*143)%width;
      disk(c,x,level(x)+sin(a.y*92+time*7)*6,1+a.size*4,"#e1ffffc0");
    }
    if(t>0){
      const strength=ease(t*6)*(1-ease((front/width-.93)*15));
      spray(c,front,level(front-76),time,foam,strength);
      if(age<1.5)spray(c,wall+140,level(wall),time,foam,1-age/1.5);
    }
    c.restore();
  };
}
