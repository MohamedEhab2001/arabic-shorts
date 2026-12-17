// Handles are normalized to each interval. Y may exceed [0,1] for anticipation.
const cubic = (a,b,u) => 3*u*(1-u)*((1-u)*a+u*b)+u**3;
export function ease(u, handles=[.33,0,.67,1]) {
  if (!Number.isFinite(u)) throw Error('Invalid time');
  if (handles==='hold') return Number(u>=1);
  if (!Array.isArray(handles) || handles.length!==4 || !handles.every(Number.isFinite))
    throw Error('Invalid handles');
  const [x,y,z,w]=handles;
  if (x<0 || x>1 || z<0 || z>1) throw Error('Invalid time handles');
  if (u<=0 || u>=1) return Number(u>=1);
  let lo=0, hi=1;
  for (let j=0;j<30;j++) {
    const p=(lo+hi)/2;
    if (cubic(x,z,p)<u) lo=p;
    else hi=p;
  }
  return cubic(y,w,(lo+hi)/2);
}

export function curve(keys) {
  const points=structuredClone(keys);
  if (!points.length) throw Error('Empty track');
  points.forEach(([time,value,handles],i)=>{
    if (![time,value].every(Number.isFinite) || (i && time<=points[i-1][0]))
      throw Error('Expected increasing times');
    ease(0,handles);
  });
  return time=>{
    if (!Number.isFinite(time)) throw Error('Invalid time');
    const i=points.findIndex(([at])=>at>=time);
    if (i<0) return points.at(-1)[1];
    if (i===0) return points[0][1];
    const [a,start,h]=points[i-1], [b,end]=points[i];
    return start+(end-start)*ease((time-a)/(b-a),h);
  };
}
