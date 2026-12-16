import {orbit,random,range,clamp,ease} from "./math.mjs";
import {canvas,rect,disk,glow,tau,gradient} from "./art.mjs";
const {PI,sin,cos,atan2,asin,sqrt,max,min,abs,floor,pow}=Math;
const W=2048,H=1024;
function noise(seed){
  const rng=random(seed),lut=Float32Array.from({length:65536},()=>rng());
  const at=(x,y)=>lut[(x&255)+((y&255)<<8)];
  return (x,y)=>{
    const a=floor(x),b=floor(y),u=ease(x-a),v=ease(y-b);
    return (1-v)*((1-u)*at(a,b)+u*at(a+1,b))+v*((1-u)*at(a,b+1)+u*at(a+1,b+1));
  };
}
async function texture(seed){
  const response=await fetch("/assets/geo/countries50.geojson");
  if(!response.ok)throw Error("Missing world geometry");
  const data=await response.json();
  const c=canvas(W,H).getContext("2d");
  c.fillStyle="white";
  for(const f of data.features){
    const g=f.geometry;
    for(const polygon of g.type==="Polygon"?[g.coordinates]:g.coordinates){
      c.beginPath();
      for(const ring of polygon){
        ring.forEach(([x,y],i)=>i?c.lineTo((180+x)*W/360,(90-y)*H/180):c.moveTo((180+x)*W/360,(90-y)*H/180));
        c.closePath();
      }
      c.fill("evenodd");
    }
  }
  const pixels=c.getImageData(0,0,W,H).data,n=noise(seed);
  for(let i=0;i<W*H;i++){
    const x=i%W,y=i>>11,k=i*4,lat=90-y*180/H;
    const relief=n(x/41,y/39)*.46+n(x/14,y/14)*.24+n(x/6,y/6)*.18+n(x/2,y/2)*.12;
    const desert=clamp((16-abs(abs(lat)-24))/12+relief-.7);
    const land=pixels[k+3]/255;
    const coast=!land&&((pixels[k+15]||pixels[k-9]||pixels[k+4*W+3]||pixels[k-4*W+3]))?1:0;
    const swirl=65*n(x/108,y/125);
    const cloud=.54*n((x+swirl)/65,y/21)+.25*n(x/20,(y+swirl)/13)+.21*relief;
    const white=max(ease((cloud-.49)*4.8),ease((abs(lat)-67+relief*12)/14));
    const ocean=1-land;
    pixels[k]=(1-white)*(land*(49+relief*64+desert*119)+ocean*7)+white*244;
    pixels[k+1]=(1-white)*(land*(81+relief*73+desert*52)+ocean*(43+relief*42+coast*61))+white*249;
    pixels[k+2]=(1-white)*(land*(45+relief*45+desert*41)+ocean*(93+relief*70+coast*37))+white*255;
    pixels[k+3]=255*ocean*(1-white);
  }
  return pixels;
}
function sky(rand){
  const bg=canvas(1080,1920),c=bg.getContext("2d");
  rect(c,0,0,1080,1920,gradient(c,0,1920,"#04081b","#12234b","#030716"));
  for(let i=0;i<125;i++){
    const x=rand()*1400-150;
    glow(c,x,430+x*.8+rand()*430,rand()*260+60,i%3?"#57469f12":"#2687be15");
  }
  for(let i=0;i<2600;i++){
    const x=rand()*1080,y=rand()*1920,r=pow(rand(),6)*1.7+.38;
    if(r>1.95)glow(c,x,y,12,"#77ccff88");
    disk(c,x,y,r,i%5?"#acd7ff9c":"#fff2dd");
  }
  return bg;
}
// Orthographic camera. Ray/sphere and ray/ring intersections use the same light.
function globe(pix,atlas,inner,outer,lat,angle,light){
  const N=pix.width,p=pix.data,ct=cos(lat),st=sin(lat),[lx,ly,lz]=light;
  const sun=ly*ct+lz*st;
  let k=0;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++,k+=4){
    const x=2*(i+.5)/N-1,y=1-2*(j+.5)/N,z2=1-x*x-y*y;
    if(z2<=0)continue;
    const z=sqrt(z2),v=y*ct+z*st;
    const a=floor((atan2(x,z*ct-y*st)/tau+angle+2)*W)&(W-1);
    const b=min(H-1,floor((.5-asin(max(-1,min(1,v)))/PI)*H));
    const q=(a+b*W)*4,d=x*lx+y*ly+z*lz;
    const t=-v/sun;
    const r2=1+2*t*d+t*t;
    const shadow=t>0?ease((r2-inner**2)*12)*ease((outer**2-r2)*8):0;
    const lum=(.09+1.14*pow(max(0,d),.65))*(1-.69*shadow);
    const rim=pow(1-z,2)*clamp(.75+d);
    const shine=pow(max(0,(d+z)/sqrt(2+2*lz)),45)*atlas[q+3]*.44;
    p[k]=atlas[q]*lum+rim*54+shine;
    p[k+1]=atlas[q+1]*lum+rim*158+shine;
    p[k+2]=atlas[q+2]*lum+rim*306+shine+12;
    p[k+3]=255;
  }
}
export async function build(s){
  const inner=range(s.inner??1.25,1.05,2.2),outer=range(s.outer??2,inner+.1,3);
  const tilt=range(s.tilt??.35,.18,.55),turns=range(s.turns??.2,-2,2);
  const rng=random(s.seed??1),bg=sky(rng),atlas=await texture(s.seed??1);
  const face=canvas(680,680),brush=face.getContext("2d"),image=brush.createImageData(680,680);
  const bands=Array.from({length:190},(_,i)=>{
    const a=i/190;
    const density=.4+.24*sin(61*a)+.14*cos(a*121)+rng()*.32;
    return {r:inner+(outer-inner)*a,alpha:a>.63&&a<.68?.04:density,color:a<.63?"#ffda9c":"#deeaff"};
  });
  const grains=Array.from({length:1700},()=>[inner+(outer-inner)*rng(),tau*rng(),.001+rng()**5*.006]);
  return (c,f)=>{
    const u=f.progress,t=f.seconds,lat=tilt+.12*cos(tau*u)-.80*ease((u-.49)/.45);
    const push=ease((u-.12)/.3)-ease((u-.58)/.37);
    const radius=264+122*push+48*u;
    c.drawImage(bg,0,0);
    c.save();c.translate(540,914);c.rotate(-.41+.20*u);c.scale(radius,radius);
    const lx=-.76+.22*u,ly=.54,lz=sqrt(1-lx*lx-ly*ly);
    const light=[lx,ly,lz];
    glow(c,0,0,1.75,"#4bb5ffad");
    for(const front of [false,true]){
      const start=front===(lat>0)?0:PI;
      c.lineWidth=1.45*(outer-inner)/190;
      for(const b of bands){
        c.globalAlpha=clamp(b.alpha);c.strokeStyle=b.color;
        c.beginPath();c.ellipse(0,0,b.r,b.r*abs(sin(lat)),0,start,start+PI);c.stroke();
      }
      c.globalAlpha=1;
      for(const [r,phase,size] of grains){
        const [x,z]=orbit(r,0,5,t,phase);
        if((z>0)!==front)continue;
        const y=z*sin(lat),dot=lx*x-ly*y+lz*z*cos(lat);
        const shade=dot<0&&r*r-dot*dot<1;
        if(size>.0066&&front&&push>.1){
          const a=size*(1+4*push);
          c.save();c.translate(x,y);c.rotate(t*1.8+phase);
          c.fillStyle="#584b51";c.beginPath();c.moveTo(-a,0);c.lineTo(-a*.6,-a);c.lineTo(a*.5,-a*.8);
          c.lineTo(a,a*.25);c.lineTo(0,a);c.closePath();c.fill();
          c.fillStyle="#fff1d3";c.beginPath();c.moveTo(-a,0);c.lineTo(-a*.6,-a);c.lineTo(a*.5,-a*.8);c.lineTo(0,0);c.fill();
          c.restore();
        }else disk(c,x,y,size,shade?"#1e243bd9":size>.004?"#ffefd5":"#bbdaf7c0");
      }
      if(!front){
        globe(image,atlas,inner,outer,lat,.54-turns*u,light);
        brush.putImageData(image,0,0);
        c.drawImage(face,-1,-1,2,2);
        c.lineWidth=.009;c.strokeStyle="#78ccff9f";c.beginPath();c.arc(0,0,1,0,tau);c.stroke();
      }
    }
    c.restore();
  };
}
