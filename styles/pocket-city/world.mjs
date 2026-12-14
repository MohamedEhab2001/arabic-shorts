import * as T from "three";
import { RoundedBoxGeometry } from "/node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js";

const gold=0xffad28, ink=0x082236, mint=0x18e597, cream=0xffe5b5, coral=0xf35336;
const wood=0xb95729, skin=0xf7a45e, hair=0x281a24, teal=0x028f81;
const sphere=new T.SphereGeometry(1,20,14);
const materials=new Map();

function put(parent, item, x=0,y=0,z=0) {
  parent.add(item);
  item.position.set(x,y,z);
  return item;
}
function group(parent,...xyz) { return put(parent,new T.Group(),...xyz); }
function mesh(parent, geometry, color, ...xyz) {
  if (!materials.has(color)) materials.set(color,new T.MeshPhongMaterial({color, shininess:26}));
  return put(parent,new T.Mesh(geometry,materials.get(color)),...xyz);
}
function box(parent,x,y,z,w,h,d,c,r=.04) {
  return mesh(parent,r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d),c,x,y,z);
}
function ball(parent,x,y,z,a,b,d,c) {
  const m=mesh(parent,sphere,c,x,y,z);
  m.scale.set(a,b,d);
  return m;
}
function parcel(parent,x,y,z,w) {
  box(parent,x,y,z,w,w*.82,w*.86,0xd88b46);
  box(parent,x,y,z,w*.2,w*.83,w*.88,cream,.01);
  box(parent,x-w*.22,y,z+w*.436,w*.23,w*.15,.014,0xffffff,0);
}
function sticker(parent,text,size,bg,fg) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle=bg;
  ctx.beginPath();
  ctx.arc(128,128,119,0,Math.PI*2);
  ctx.fill();
  ctx.strokeStyle=fg;
  ctx.lineWidth=10;
  ctx.stroke();
  ctx.fillStyle=fg;
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  ctx.font="bold 151px Arial";
  ctx.fillText(text,128,136,202);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const sprite=put(parent,new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false})));
  sprite.scale.setScalar(size);
  return sprite;
}
function person(parent,x,z,merchant) {
  const body=group(parent,x,0,z);
  body.rotation.y=merchant?.48:-.65;
  const shirt=merchant ? gold : coral;
  const eyes=[];
  for (const d of [-1,1]) {
    box(body,.2*d,.46,0,.32,.8,.37,ink,.12);
    box(body,.2*d,.15,.07,.36,.23,.59,cream,.09);
    ball(body,.46*d,1.23,.18,.19,.22,.41,shirt).rotation.x=.28;
    ball(body,.42*d,1.15,.53,.16,.16,.19,skin);
  }
  box(body,0,1.1,0,.89,.98,.62,shirt,.25);
  const head=group(body,0,2.01,0);
  box(head,0,0,0,1.13,1.08,1,skin,.42);
  for(const d of [-1,1]) {
    ball(head,d*.55,-.06,0,.12,.15,.11,skin);
    ball(head,d*.48,.25,-.15,.16,.31,.32,hair);
    const eye=group(head,d*.216,.014,.49);
    eyes.push(eye);
    ball(eye,0,0,0,.066,.098,.046,hair);
    ball(eye,.017,.028,.043,.018,.024,.011,0xffffff);
    ball(head,d*.21,.19,.465,.116,.036,.032,hair).rotation.z=-d*.095;
    if(merchant) ball(head,d*.115,-.165,.52,.14,.066,.054,hair).rotation.z=-d*.23;
  }
  ball(head,0,-.08,.5,.08,.074,.084,skin);
  ball(head,0,-.256,.449,.125,.053,.026,0x842b29);
  ball(head,0,.425,-.055,.64,.29,.56,hair);
  for(let i=0;i<6;i++) ball(head,-.45+i*.18,.451+.08*Math.sin(i),.33,.175,.174,.155,hair);
  if(!merchant) {
    box(body,0,1.39,.61,.48,.73,.086,ink,.065).rotation.x=-.2;
    ball(body,0,1.4,.67,.08,.08,.02,mint);
    for(const d of [-1,1]) ball(body,d*.26,1.19,.57,.105,.127,.11,skin);
  }
  return (time,active)=>{
    head.rotation.y=.12*Math.sin(2.2*time)+(active?.13:0);
    head.rotation.x=.13+.1*Math.sin(time*3)+(active?-.23:0);
    for(const eye of eyes) eye.scale.y=1-.95*Math.pow(Math.max(0,Math.cos(time*1.62+x)),180);
  };
}
function shop(city) {
  const s=group(city,-1.91,0,-.28);
  box(s,0,1.72,-1.03,3.64,3.43,.38,0xffba6a,.14);
  box(s,0,1.62,-.81,3.12,2.64,.14,0x803b22);
  for(let j=0;j<3;j++) {
    box(s,0,.42+j*.76,-.64,3.05,.09,.45,wood);
    for(let i=0;i<4;i++) parcel(s,i*.72-1.1,.71+j*.76,-.61,.54);
  }
  for(const d of [-1,1]) box(s,d*1.64,1.59,.4,.155,3.18,.17,wood);
  box(s,0,1,.82,3.37,.29,.81,0xb35d2a,.08);
  for(let i=0;i<12;i++) box(s,i*.26-1.43,.44,.74,.25,.9,.56,i%2?0xf8ad60:0xe89448,.02);
  for(let i=0;i<11;i++) {
    const x=(i-5)*.35,c=i%2?cream:teal;
    box(s,x,3.24,-.23,.36,.15,2.1,c).rotation.x=.235;
    box(s,x,2.92,.784,.35,.39,.18,c,.08);
    ball(s,x,2.76,.783,.175,.161,.094,c);
  }
  box(s,.38,1.41,1,.84,.53,.056,ink).rotation.x=.2;
  ball(s,.38,1.41,1.036,.065,.065,.024,cream);
  parcel(s,-.99,1.42,.94,.65);
  parcel(s,-1.31,.42,1.62,.94);
  return person(s,0,-.01,true);
}

export function buildCity(scene) {
  const city=group(scene);
  // Landscape phone, glass bezel, speaker perforations, circuit traces.
  box(scene,0,-.44,0,8.55,.72,4.6,0x4c7688,.34);
  box(scene,0,-.34,0,8.62,.49,4.63,ink,.21);
  box(scene,0,-.12,0,8.47,.18,4.54,mint,.09);
  box(scene,0,-.07,0,8.42,.16,4.46,0x063939,.085);
  box(scene,0,-.43,2.32,.77,.16,.045,0x010b19);
  for(const d of [-1,1]) for(let i=0;i<6;i++) ball(scene,d*(.8+.18*i),-.42,2.32,.054,.054,.016,0x010c16);
  for(let i=0;i<18;i++) {
    const x=(i-8.5)*.43;
    box(scene,x,.019,1.55,.036,.019,.8,i%3?teal:gold,0);
    box(scene,x,.03,1.96,.09,.026,.09,gold,0);
  }
  box(city,0,.045,0,7.72,.09,3.53,0xf1b876);
  for(let i=0;i<10;i++) box(city,(i-4.5)*.755,.097,1.5,.74,.075,.45,cream,.033);
  const lid=group(scene,0,0,-2.16);
  box(lid,0,.03,2.17,8.42,.14,4.4,0x267084,.067);
  box(lid,0,.116,2.17,8.21,.05,4.19,0x032036,.025);
  for(let i=0;i<10;i++){
    const x=(i-4.5)*.78,h=1.42+.28*((i*7)%5);
    box(city,x,h/2,-1.63,.77,h,.47,i%2?0xfab15b:0xf28b4c);
    for(const d of [-1,1]) box(city,x+d*.16,h-.4,-1.386,.157,.36,.031,0x185568);
  }
  // Dome, minaret and the palms frame the little street.
  ball(city,.89,2.18,-1.62,.74,.75,.69,teal);
  box(city,.89,2.96,-1.62,.065,.49,.065,gold);
  box(city,1.89,1.74,-1.59,.38,3.48,.4,cream);
  box(city,1.89,3.14,-1.59,.62,.18,.65,wood);
  ball(city,1.89,3.48,-1.59,.23,.43,.23,teal);
  const palm=group(city,3.17,0,-.9);
  box(palm,0,1.52,0,.21,3,.22,wood,.09).rotation.z=-.08;
  for(let i=0;i<9;i++){
    const branch=group(palm,.12,3.06,0);
    branch.rotation.y=i*2.4;
    ball(branch,.46,0,0,.68,.136,.23,i%2?0x15955a:0x06684d).rotation.z=i%2?.51:-.31;
  }
  const seller=shop(city), customer=person(city,2.02,.45,false);
  for(const x of [-1.95,2.02]) ball(city,x,.131,.46,.79,.015,.49,0xb87c4b);
  const logo=sticker(lid,"☎︎",1.34,"#00b463","#ffffff");
  logo.position.set(0,.21,2.18);
  const mail=sticker(scene,"?",1.07,"#17be84","#ffffff");
  const offer=sticker(scene,"%",1.07,"#ed5229","#ffffff");
  const reply=sticker(scene,"✓",1.07,"#0cb576","#ffffff");
  const coins=Array.from({length:4},()=>{
    const coin=group(scene);
    mesh(coin,new T.CylinderGeometry(.255,.255,.09,24),gold).rotation.x=Math.PI/2;
    mesh(coin,new T.TorusGeometry(.19,.02,6,24),cream,0,0,.05);
    box(coin,0,0,.057,.052,.245,.03,cream);
    return coin;
  });
  const dots=Array.from({length:17},(_,i)=>ball(scene,-1.7+i*.22,0,.98,.04,.04,.04,mint));
  return ({scene:{shot},time,progress:p})=>{
    const open=shot==="reveal"?Math.min(1,p*2.1):1;
    lid.rotation.x=-1.67*(1-(1-open)**3);
    city.scale.y=Math.max(.001,1-(1-open)**2);
    city.visible=open>.035;
    seller(time,shot==="reply"||shot==="charge");
    customer(time,shot==="ask"||shot==="delivery");
    palm.rotation.z=.025*Math.sin(time*1.8);
    const u=shot==="ask"?1-p:p;
    mail.visible=shot==="ask";
    reply.visible=shot==="reply"||shot==="delivery";
    offer.visible=shot==="offer";
    for(const icon of [mail,reply,offer]) icon.position.set(-1.65+3.54*u,1.93+1.39*Math.sin(Math.PI*u),1.16);
    dots.forEach((dot,i)=>{
      dot.visible=mail.visible||reply.visible||offer.visible;
      dot.position.y=1.93+1.39*Math.sin(Math.PI*i/16);
      dot.scale.setScalar(.037+.014*Math.cos(11*u-i*.7));
    });
    coins.forEach((coin,i)=>{
      coin.visible=shot==="charge"||shot==="end";
      const k=(p*1.5+i/4)%1;
      coin.position.set(-1.59+1.64*k,1.48+3.07*k,1.23-.75*k);
      coin.rotation.y=k*6.28;
      coin.scale.setScalar(Math.min(1,6*k,6*(1-k)));
    });
    logo.visible=shot==="reveal"||shot==="charge"||shot==="end";
    if(open>0) {
      logo.position.set(0,.21,2.18).lerp(lid.worldToLocal(new T.Vector3(0,4.41,.49)),open**2);
    } else logo.position.set(0,.21,2.18);
  };
}
