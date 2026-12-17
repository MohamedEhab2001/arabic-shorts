// Global time samples the audio envelope. Art-directed keys use local seconds.
import {track} from './pose.mjs';

export function speech(env,time,seconds,sync={}){
  const at=(time-track(sync.offset,seconds))*env?.rate;
  function read(key,fallback){
    const values=env?.[key];
    if(!values||!Number.isFinite(at)||at<0||at>=values.length)return fallback;
    const i=Math.floor(at),u=at-i;
    return (1-u)*values[i]+u*(values[i+1]??values[i]);
  }
  const unit=x=>Math.min(1,Math.max(0,x));
  const open=unit(track(sync.open,seconds,read('open',0))*track(sync.gain,seconds,1));
  const wide=unit(track(sync.wide,seconds,read('wide',.5)));
  return {open,wide,shape:open<.08?'closed':wide<.33?'round':wide>.67?'wide':'open'};
}
