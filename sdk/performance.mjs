// Absolute-time controls. Rigs opt in and keep ownership of their silhouettes.
export const tiers = Object.freeze(['light','standard','advanced','cinematic','ultra']);
export function performanceProfile(name) {
  const i = tiers.indexOf(name);
  if (i < 0) throw Error('Unknown performance tier');
  return Object.freeze({name, level:i, detail:i/4, motion:[0,.32,.62,.84,1][i],
    samples:[1,1,2,4,8][i], shadow:[512,1024,2048,4096,4096][i],
    textureScale:[1,1,1.5,2,2.5][i], particles:[4,12,48,100,160][i]});
}

// Solve the elbow or knee in local coordinates. Return a bounded end point
// as well as reach error, so a caller can move the shoulder or the prop.
export function joint([x,y],[u,v],a,b,sign=1) {
  if (![x,y,u,v,a,b].every(Number.isFinite) || a<=0 || b<=0 || Math.abs(sign)!==1)
    throw Error('Invalid joint');
  const radius=Math.hypot(u-x,v-y);
  const d=Math.min(a+b,Math.max(1e-7,Math.abs(a-b),radius));
  const dx=radius?(u-x)/radius:1, dy=radius?(v-y)/radius:0;
  const along=(a*a-b*b+d*d)/(2*d);
  const normal=sign*Math.sqrt(Math.max(0,a*a-along*along));
  return {pivot:[x+dx*along-dy*normal,y+dy*along+dx*normal],
    end:[x+dx*d,y+dy*d],error:radius-d};
}

// Causal damped step response. No cross-frame state or dependence on seek order.
export function settle(elapsed,frequency=13,damping=6) {
  if (elapsed<=0) return 0;
  return Math.exp(-damping*elapsed)*Math.sin(frequency*elapsed);
}

export function follow(signal,time,lag,samples) {
  if (!Number.isInteger(samples)||samples<1||samples>32||!(lag>=0))
    throw Error('Invalid follow-through');
  let sum=0;
  for(let i=0;i<samples;i++) sum+=signal(Math.max(0,time-lag*(i+.5)/samples));
  return sum/samples;
}
