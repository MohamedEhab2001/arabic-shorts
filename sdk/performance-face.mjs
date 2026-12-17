import {layers} from './acting.mjs';
import {ease} from './curves.mjs';

export function expression({tracks=[],blinks=[]}) {
  const sample=layers(tracks);
  const bounds={gaze:[-1,1],vertical:[-1,1],blink:[0,1],smile:[0,1],wide:[0,1],speech:[0,1]};
  if (!blinks.every(Number.isFinite)) throw Error('Invalid blink time');
  return (time,base={})=>{
    const pose=sample(time,base);
    let lid=pose.blink??0;
    for (const at of blinks) {
      const dt=time-at;
      lid=Math.max(lid,ease((dt+.07)/.07)-ease((dt-.02)/.11));
    }
    const result={...pose,blink:lid};
    for (const [name,[lo,hi]] of Object.entries(bounds)) {
      const value=result[name]??0;
      if (!Number.isFinite(value)) throw Error('Invalid face control');
      result[name]=Math.max(lo,Math.min(hi,value));
    }
    return result;
  };
}
