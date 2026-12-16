// Pure absolute-time tracks; render order never changes a pose.
export function sample(keys, time) {
  if (!keys.length || keys.some(([t,v],i)=>!Number.isFinite(t) || !Number.isFinite(v) || (i && t<=keys[i-1][0])))
    throw Error("Expected ordered numeric keyframes");
  const index=keys.findIndex(([t])=>t>=time);
  if (index<=0) return keys[index<0 ? keys.length-1 : 0][1];
  const [a,x]=keys[index-1], [b,y]=keys[index];
  const u=(time-a)/(b-a);
  return x+(y-x)*u*u*(3-2*u);
}

export function elbow([x,y],[tx,ty],upper,lower,side=1) {
  const dx=tx-x, dy=ty-y, d=Math.hypot(dx,dy);
  if (!(d>0 && upper>0 && lower>0 && d<=upper+lower && d>=Math.abs(upper-lower)))
    throw Error("Unreachable joint");
  const along=(upper**2-lower**2+d**2)/(2*d);
  const offset=Math.sqrt(Math.max(0,upper**2-along**2))*Math.sign(side);
  return [x+(dx*along-dy*offset)/d,y+(dy*along+dx*offset)/d];
}
