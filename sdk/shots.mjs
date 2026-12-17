import {curve} from './curves.mjs';

// Integer, half-open edit intervals. Retiming leaves the simulation clock intact.
export function editList(shots) {
  let end=0;
  const edits=shots.map(({frames,source,view,camera={}})=>{
    if (!Number.isSafeInteger(frames)||frames<1||!Number.isSafeInteger(source)||source<0||!view)
      throw Error('Invalid shot');
    const start=end;
    end+=frames;
    const tracks=Object.entries(camera).map(([key,keys])=>[key,curve(keys)]);
    return {start,end,view,source,tracks};
  });
  if (!end) throw Error('Empty edit');
  return {frames:end,read(index){
    if (!Number.isSafeInteger(index)||index<0||index>=end) throw Error('Outside edit');
    const shot=edits.find(s=>index<s.end);
    const frame=index-shot.start;
    const u=frame/Math.max(1,shot.end-shot.start-1);
    return {view:shot.view,frame,source:shot.source+frame,
      camera:Object.fromEntries(shot.tracks.map(([k,sample])=>[k,sample(u)]))};
  }};
}
