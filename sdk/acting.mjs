import {curve} from './curves.mjs';

// Add time-offset controls to the main performance. Volume-preserving in 2D.
export function layers(tracks) {
  const channels=tracks.map(({control,keys,lag=0,gain=1})=>{
    if (!control || ![lag,gain].every(Number.isFinite)) throw Error('Invalid layer');
    return {control,read:curve(keys),lag,gain};
  });
  return (time,base={})=>{
    const pose={...base};
    for (const {control,read,lag,gain} of channels) {
      const value=(pose[control]??0)+read(time-lag)*gain;
      if (!Number.isFinite(value)) throw Error('Invalid result');
      Object.defineProperty(pose,control,{value,enumerable:true,configurable:true});
    }
    return pose;
  };
}
export function squash(compression,limit=.12) {
  if (![limit,compression].every(Number.isFinite)||limit<0||limit>=1) throw Error('Invalid squash');
  const h=1-Math.min(limit,Math.max(-limit,compression));
  return [1/h,h];
}
