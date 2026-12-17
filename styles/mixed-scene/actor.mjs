import {speech} from "../../sdk/speech.mjs";
import {skeleton,track} from '../../sdk/pose.mjs';

export async function prepareActors(state){
  state.actors=new Map();
  if(state.timeline.scenes.some(s=>s.mode==='actor' && s.world3d)){
    const {createStage}=await import('./stage3d.mjs');
    state.actorStage=createStage(state.timeline.actorTier);
  }
  for(const [revision,skin] of Object.entries(state.timeline.actorSkins??{})){
    const layers={};
    for(const [name,src] of Object.entries(skin.layers??{})){
      if(!/^data:image\/png;base64,/.test(src))throw Error('Expected embedded PNG');
      const image=new Image();
      image.src=src;
      await image.decode();
      layers[name]=image;
    }
    state.actors.set(revision,{...skin,layers});
  }
}

function local(c,[x,y],angle,paint){
  c.save();
  try{c.translate(x,y);c.rotate(angle);paint()}finally{c.restore()}
}

function circle(c,x,y,r,fill,edge,w=3){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
}
function box(c,x,y,w,h,r,color,edge){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=3;c.stroke()}
}
function link(c,a,b,width,color,edge,image){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  local(c,a,Math.atan2(-dx,dy),()=>{
    if(image)c.drawImage(image,-width/2,-4,width,len+8);
    else box(c,-width/2,-width/2,width,len+width,width/2,color,edge);
  });
}

function face(c,p,skin,mouth,t,plugin){
  const {layers:l,colors:{skin:fill,ink}}=skin;
  local(c,[8*p.turn,p.shoulder-p.head-26],p.tilt,()=>{
    c.scale(p.head/100,p.head/100);
    if(plugin){
      plugin(c,{part:"face",time:t,seconds:t,pose:p,mouth,ink,accent:skin.colors.accent});
      return;
    }
    if(l.head){
      c.drawImage(l.head,-100,-100,200,200);
      if(l.blink&&p.blink>.5)c.drawImage(l.blink,200*skin.eyes[0]-150,200*skin.eyes[1]-20-100,100,40);
      const image=l[mouth.shape]??l.mouth;
      if(image&&(mouth.open>.03||l.closed)){
        const h=4+40*mouth.open;
        const width=42+28*mouth.wide;
        c.drawImage(image,200*skin.mouth[0]-100-width/2,200*skin.mouth[1]-100-h/2,width,h);
      }
      return;
    }
    circle(c,0,0,96,fill,ink,5);
    c.translate(29*p.turn,0);
    for(const k of [-1,1]){
      const h=2+(1-p.blink)*(22+10*p.surprise);
      box(c,33*k-8+8*p.gaze,-12-h/2,16,h,8,ink);
      local(c,[33*k,-45-10*p.surprise],k*.24*p.smile,()=>box(c,-19,-4,38,8,4,ink));
    }
    const width=16+19*mouth.wide;
    c.beginPath();c.moveTo(-width,32);
    c.quadraticCurveTo(0,32+20*p.smile,width,32);
    c.quadraticCurveTo(0,32+20*p.smile+60*mouth.open,-width,32);
    c.strokeStyle=ink;c.lineWidth=5;c.fillStyle=ink;c.fill();c.stroke();
  });
}

function fingers(c,arm,colors){
  const {kind,curl}=arm.plan;
  const {ink,skin}=colors;
  local(c,arm.end,arm.angle,()=>{
    c.scale(arm.side,1);
    const closed=arm.weight;
    if(kind==='support'){
      box(c,-29,-6,58,18,9,skin,ink);
      link(c,[-22,0],[-28,-22*closed],11,skin,ink);
      for(let i=0;i<3;i++)link(c,[7,6*i],[26,-11*closed+i*7],8,skin,ink);
    }else if(kind==='pinch'){
      box(c,-12,2,30,21,10,skin,ink);
      link(c,[3,9],[-16*closed,-8*closed],14,skin,ink);
    }else{
      const width=16+14*curl*closed;
      for(let i=0;i<4;i++)box(c,-width+5,i*10-20,width+15,12,6,skin,ink);
      link(c,[11,-19],[0,-5],12,skin,ink);
    }
  });
}

export function drawActor(c,f){
  const a=f.scene.action??{},t=f.seconds,skin=f.actors.get(f.scene.actor.revision);
  if(!skin)throw Error('Unresolved actor revision');
  const p=skeleton(skin,a,t);
  const {layers:l,colors}=skin;
  const {ink,cloth,accent}=colors;
  if(!f.scene.world3d?.transparent){
    c.fillStyle=f.theme.background??'#fff4df';c.fillRect(0,0,1080,1920);
  }
  const scale=track(a.scale,t,1.64);
  const x=track(a.x,t,540)+scale*p.travel,y=track(a.y,t,1380);
  const limb=f.plugins.get(a.limbPlugin);
  function drawPart(c,part,joints){
    if(!limb)return false;
    c.save();
    try{
      return limb(c,{part,joints,pose:p,time:t,seconds:t,colors})===true;
    }finally{c.restore()}
  }
  function paint(c,pass){
    local(c,[x,y],0,()=>{
      c.scale(scale,scale);
      if(pass!=='hands'){
        c.fillStyle='#13253229';c.beginPath();c.ellipse(0,15,137,14,0,0,7);c.fill();
        for(const leg of p.legs){
          if(drawPart(c,"leg",leg))continue;
          link(c,leg.root,leg.joint,22,ink,ink,l.thigh);
          link(c,leg.joint,leg.end,18,ink,ink,l.shin);
          local(c,leg.end,0,()=>{
            c.scale(leg.side,1);
            if(l.foot)c.drawImage(l.foot,-21,-21,58,38);
            else{
              box(c,-16,-21,35,32,8,accent,ink);
              box(c,-17,-8,57,24,10,accent,ink);
              box(c,-17,10,58,8,3,ink,ink);
            }
          });
        }
        local(c,[p.shift,0],0,()=>{
          link(c,[0,p.shoulder],[0,p.shoulder-47],29,colors.skin,ink);
          const costume=f.plugins.get(a.costumePlugin);
          if(costume)local(c,[0,p.shoulder],0,()=>costume(c,{part:"costume",pose:p,time:t,seconds:t,colors}));
          else if(l.torso)c.drawImage(l.torso,-63,p.shoulder-20,126,190);
          else{
            box(c,-59,p.shoulder-15,118,180,23,cloth,ink);
            box(c,-58,p.shoulder-14,116,21,10,accent,ink);
            for(let i=0;i<4;i++)circle(c,0,p.shoulder+36+i*32,4,colors.skin);
          }
          face(c,p,skin,speech(f.timeline.voice_env,f.time,t,a.sync),t,f.plugins.get(a.facePlugin));
        });
        for(const arm of p.arms){
          if(drawPart(c,"arm",arm))continue;
          link(c,arm.root,arm.joint,32,cloth,ink,l.upper);
          link(c,arm.joint,arm.end,21,colors.skin,ink,l.lower);
          circle(c,...arm.end,19,colors.skin,ink);
        }
      }
      if(pass==='flat')for(const {prop,center,angle} of p.props)local(c,center,angle,()=>{
        const {width:w,height:h,color=accent}=prop;
        box(c,-w/2,-h/2,w,h,Math.min(w,h)*.15,color,ink);
        box(c,-.4*w,-.32*h,.48*w,.12*h,2,'#ffffff70');
        if(prop.handle)circle(c,(prop.handle[0]-.5)*w,(prop.handle[1]-.5)*h,17,'transparent',ink,8);
      });
      if(pass!=='body'){
        for(const item of p.props)drawPart(c,'surface',item);
        for(const arm of p.arms){
          if(arm.plan&&!drawPart(c,'grip',arm))fingers(c,arm,colors);
        }
      }
    });
  }
  if(f.scene.world3d) f.actorStage.draw(f.scene,c,t,{scale,x,y,props:p.props},paint);
  else paint(c,'flat');
}
