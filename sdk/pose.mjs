import {sample} from './motion.mjs';
import {grasp,planGrip,solve,carry,projectBend} from './grip.mjs';

export function track(value,t,fallback=0){
  if(value===undefined)return fallback;
  if(Number.isFinite(value))return value;
  if(!Array.isArray(value))throw Error('Invalid track');
  return sample(value,t);
}
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const lerp=(a,b,t)=>a+(b-a)*t;

// Two alternating stances. The planted ankle remains fixed in world space.
export function foot(phase,side,stride) {
  const step=Math.floor(phase), u=phase-step;
  const swing=(step%2===0?-1:1)===side;
  return [(step+.5+(swing?2*ease(u)-1:0)-phase)*stride,
    swing?-stride*.36*Math.sin(Math.PI*u)**2:0];
}

export function skeleton(skin,action,t){
  const {upper,lower,thigh,shin,shoulders,head}=skin.sizes;
  const stride=Math.min(100,(thigh+shin)*.36);
  const travel=track(action.travel,t), phase=travel/stride;
  const motion=Math.min(1,Math.abs(track(action.travel,t+.04)-track(action.travel,Math.max(0,t-.04)))/8);
  const standing=action.travel===undefined;
  const length=thigh+shin;
  const load=Math.max(-1,Math.min(1,track(action.weightShift,t)));
  const shift=standing ? load*length*.064 : 0;
  const stance=length*.16;
  const socket=length*.083;
  // The farther leg sets the highest possible pelvis without sliding a foot.
  const reach=stance-socket+Math.abs(shift);
  const hip=standing ? -Math.sqrt((length*.998)**2-reach**2)
                     : -length*.93+motion*5*Math.cos(phase*2*Math.PI);
  const shoulder=hip-151+2.7*Math.sin(t*3.7);
  const legs=[],arms=[];
  for(const side of [-1,1]){
    const [dx,dy]=foot(phase,side,stride);
    const root=[shift+side*socket,hip];
    const target=standing?[side*stance,0]:[dx,dy];
    const chain=solve(root,target,thigh,shin,standing?-side:-1);
    const bend=.13-.10*side*load;
    legs.push({root,side,...(standing?projectBend(root,chain,bend):chain)});
    const origin=[shift+side*shoulders,shoulder];
    const x=side*(24-motion*83*Math.cos(phase*Math.PI));
    const y=Math.sqrt(Math.max(0,(.92*(upper+lower))**2-x*x));
    const rest=[origin[0]+x,origin[1]+y];
    arms.push({root:origin,upper,lower,side,rest,...solve(origin,rest,upper,lower,-side)});
  }
  const props=[],used=new Set();
  for(const prop of action.props??[]){
    const plan=planGrip(prop);
    const indexes=plan.kind==='pair'?[0,1]:[prop.hand==='left'?0:1];
    const selected=indexes.map(i=>arms[i]);
    const start=prop.pickup??0,stop=prop.release??Infinity;
    if(!Number.isFinite(start)||start<0||!(stop>start))throw Error('Invalid contact timing');
    const weight=ease((t-start+.32)/.32)*ease((stop+.32-t)/.32);
    const at=Math.min(stop,Math.max(start,t));
    const center=[track(prop.x,at,plan.kind==='pair'?0:selected[0].side*166),
      track(prop.y,at,hip-92)];
    const angle=track(prop.angle,at);
    const result=grasp(plan,{center,angle},selected);
    if(weight>0){
      if(!result.attached)throw Error('Prop outside reach. Move the contact closer.');
      selected.forEach((arm,i)=>{
        if(used.has(arm))throw Error('Overlapping hand assignments');
        used.add(arm);
        const target=arm.rest.map((v,j)=>lerp(v,result.joints[i].end[j],weight));
        const reach=carry(arm.root,target,upper,lower,arm.side,weight);
        Object.assign(arm,reach,{plan,weight,angle});
      });
    }
    props.push({prop,center,angle});
  }
  const blink=1-ease(Math.abs(((t+.55)%3)-1.5)/.09);
  return {travel,hip,shift,shoulder,arms,legs,props,head,blink,
    turn:track(action.turn,t),tilt:track(action.tilt,t),smile:track(action.smile,t,.7),
    surprise:track(action.surprise,t),gaze:track(action.gaze,t)};
}
