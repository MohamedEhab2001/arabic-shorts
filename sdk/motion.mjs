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

// Transform around a local anchor in design pixels. The caller owns save/restore.
export function transform(ctx, motion, seconds) {
  const {anchor=[0,0], entrance="none", duration=.4, delay=0} = motion;
  if (![...anchor,seconds,duration,delay].every(Number.isFinite) || anchor.length!==2 || duration<=0)
    throw Error("Invalid transform timing or anchor");
  const u=Math.max(0,Math.min(1,(seconds-delay)/duration));
  const read=(name,fallback)=>motion[name] ? sample(motion[name],seconds) : fallback;
  let scale=read("scale",1), y=read("y",0);
  switch (entrance) {
    case "pop": scale*=1-(1-u)**3*Math.cos(8*u); break;
    case "rise": y+=100*(1-u)**3; break;
    case "none": break;
    default: throw Error("Unknown entrance");
  }
  ctx.globalAlpha*=Math.min(1,Math.max(0,read("opacity",1)))*(entrance==="none"?1:Math.min(1,u*4));
  ctx.translate(anchor[0]+read("x",0),anchor[1]+y);
  ctx.rotate(read("rotation",0));
  ctx.scale(scale,scale);
  ctx.translate(-anchor[0],-anchor[1]);
}
