import {curve} from './curves.mjs';
import {attachment,compose,relative} from './spaces.mjs';

// Grasp from above. All actions run on the shot clock, never on wall time.
// The projection is side-on for the hand and front-on for the lid.
export function extract({asset,size,start=0,duration,autoClose=true,
                         socket,exit,reach,grasp=[0,0,0],latchLength}) {
  for(const pose of [socket,reach,exit,grasp]) compose([0,0,0],pose);
  if (size.length!==2 || !asset.fits([size[0],size[1]+2])) throw Error('Prop does not fit');
  if (![start,duration,latchLength].every(Number.isFinite) || duration<=0 || latchLength<0)
    throw Error('Invalid action');
  const [mx,my]=asset.sample(0).mouth;
  const [w,h]=size;
  const home=[mx,my+h/2+2,0];
  if (Math.abs(exit[0]-mx)+w/2>asset.sample(0).width/2 ||
      exit[1]+h/2>=my || exit[2]!==0) throw Error('Blocked exit');
  // Once the lid starts closing keep even the rotated corners clear.
  const clearance=socket[2]===0?h/2:Math.hypot(w,h)/2;
  if (Math.max(exit[1],socket[1])+clearance>=my) throw Error('Blocked presentation');
  const lift=curve([[0,0],[.18,0],[.36,1],[.84,1],[1,autoClose?0:1]]);
  const unlock=curve([[0,0],[.11,0],[.18,1],[.94,1],[1,autoClose?0:1]]);
  const grip=curve([[0,0],[.52,0],[.6,1]]);
  const pull=curve([[0,0],[.6,0,[.35,0,.56,1]],[.84,1]]);
  const show=curve([[0,0],[.84,0,[.24,0,.35,1]],[1,1]]);
  const enter=curve([[0,0],[.11,1]]);
  const insert=curve([[.36,0],[.54,1]]);
  const blend=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u);
  const localHand=u=>{
    const {lid:[x,y,r]}=asset.sample(lift(u));
    const latch=[x,y+latchLength*Math.cos(r),reach[2]];
    const target=compose(blend(blend(home,exit,pull(u)),socket,show(u)),grasp);
    return blend(blend(reach,latch,enter(u)),target,insert(u));
  };
  const item=attachment(()=>[0,0,0],home,[{at:.6,parent:localHand}]);
  return time=>{
    const u=Math.max(0,Math.min(1,(time-start)/duration));
    const hand=localHand(u), prop=item(u);
    return {open:lift(u),unlock:unlock(u),grip:grip(u),hand,prop,
            held:u>=.6,inside:prop[1]+(Math.abs(Math.sin(prop[2]))*w+Math.abs(Math.cos(prop[2]))*h)/2>my,offset:relative(hand,prop)};
  };
}
