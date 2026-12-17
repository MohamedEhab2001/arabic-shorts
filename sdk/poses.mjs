// Semantic controls stay in normalized units until the character binds them.
export function mixPose(from,to,weight) {
  if (!Number.isFinite(weight) || weight<0 || weight>1) throw Error('Invalid weight');
  const names=Object.keys(from);
  if (names.length!==Object.keys(to).length) throw Error('Incompatible controls');
  return Object.fromEntries(names.map(key=>{
    const a=from[key], b=to[key];
    if (![a,b].every(Number.isFinite)) throw Error('Invalid control '+key);
    return [key,a+(b-a)*weight];
  }));
}

export function poseLibrary(poses) {
  const library=new Map(Object.entries(poses));
  const first=library.values().next().value;
  if (!first || !Object.keys(first).length) throw Error('No controls');
  for (const [key,pose] of library) library.set(key,Object.freeze(mixPose(first,pose,1)));
  return (name,next=name,weight=0)=>{
    if (!library.has(name) || !library.has(next)) throw Error('Unknown pose');
    return mixPose(library.get(name),library.get(next),weight);
  };
}

export function bindPose(controls,ranges) {
  return Object.fromEntries(Object.entries(ranges).map(([key,[lo,hi]])=>{
    if (![lo,hi,controls[key]].every(Number.isFinite)) throw Error('Missing mapping '+key);
    return [key,lo+(hi-lo)*controls[key]];
  }));
}
