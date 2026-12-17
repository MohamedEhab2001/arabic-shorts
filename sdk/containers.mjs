import {compose} from './spaces.mjs';

export function container({size,opening,travel,hinge,latch=[0,0]}) {
  if (![size,opening,travel,latch].every(v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)) ||
      !size.every(v=>v>0) || !Number.isFinite(hinge)) throw Error('Invalid container');
  const [width,height]=size;
  return Object.freeze({
    fits:([w,h])=>[w,h].every(n=>Number.isFinite(n)&&n>0)&&w<=width&&h<=height,
    sample(progress) {
      if (!(progress>=0 && progress<=1 && Number.isFinite(progress))) throw Error('Invalid opening');
      const lid=[opening[0]+progress*travel[0],opening[1]+progress*travel[1],progress*hinge];
      return {lid,latch:compose(lid,[...latch,0]),mouth:[...opening],width,height};
    }
  });
}
