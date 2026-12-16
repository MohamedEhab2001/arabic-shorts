// SI for flight and orbits. The flood uses non-dimensional model units.
export const clamp=x=>Math.max(0,Math.min(1,x));
export const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
export function range(x,a,b){
  if(!Number.isFinite(x)||x<a||x>b)throw Error("Expected a number in "+a+"…"+b);
  return x;
}
export function random(seed){
  let s=seed>>>0;
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
}
export function launch(v,g){
  range(v,.1,100);range(g,.01,100);
  const peak=v/g;
  return {peak,height:v*v/(2*g),duration:2*peak,
    at:t=>{t=Math.max(0,Math.min(2*peak,t));return Math.max(0,t*(v-g*t/2))}};
}
// Solve Kepler's equation for a bound elliptic orbit in the x,z plane.
export function orbit(radius,eccentricity,mu,t,phase=0){
  range(radius,.001,1e10);range(eccentricity,0,.85);range(mu,.0001,1e21);
  const m=(phase+t*Math.sqrt(mu/radius**3))%(2*Math.PI);
  let E=m;
  for(let i=0;i<10;i++)E-=(E-eccentricity*Math.sin(E)-m)/(1-eccentricity*Math.cos(E));
  return [radius*(Math.cos(E)-eccentricity),radius*Math.sqrt(1-eccentricity**2)*Math.sin(E)];
}
// Rusanov finite volume flux. Reflecting walls. Substeps satisfy CFL.
export function reservoir({left=1,right=.08,gate=.31,cells=192}={}){
  range(left,.01,2);range(right,.01,2);range(gate,.12,.7);range(cells,48,512);
  if(!Number.isInteger(cells))throw Error("Integer cell count required");
  const h=Float64Array.from({length:cells},(_,i)=>i/cells<gate?left:right);
  const q=new Float64Array(cells),flux=new Float64Array(cells+1),force=flux.slice();
  const dx=10/cells,cache=[h.slice()];
  function advance(){
    let remaining=1/60;
    while(remaining>1e-10){
      let speed=0;
      for(let i=0;i<=cells;i++){
        const a=i?i-1:0,b=Math.min(i,cells-1);
        const l=h[a],r=h[b],p=i?q[a]:-q[a],s=i===cells?-q[b]:q[b];
        const c=Math.max(Math.abs(p/l)+Math.sqrt(l),Math.abs(s/r)+Math.sqrt(r));
        speed=Math.max(speed,c);
        flux[i]=(p+s-c*(r-l))*.5;
        force[i]=(p*p/l+s*s/r+.5*(l*l+r*r)-c*(s-p))*.5;
      }
      const dt=Math.min(remaining,.42*dx/speed);
      for(let i=0;i<cells;i++){
        h[i]+=dt/dx*(flux[i]-flux[i+1]);
        q[i]+=dt/dx*(force[i]-force[i+1]);
        if(!(h[i]>0&&Number.isFinite(q[i])))throw Error("Unstable surface");
      }
      remaining-=dt;
    }
    cache.push(h.slice());
  }
  return t=>{
    const n=Math.round(range(t,0,30)*60);
    while(cache.length<=n)advance();
    return cache[n].slice();
  };
}
// Released fragments, independent of draw order or worker count.
export function debris(seed,count){
  const rand=random(seed);
  return Array.from({length:range(count,0,4000)},()=>({
    start:rand(),x:rand(),y:rand(),vx:rand(),vy:rand(),size:rand(),spin:rand()*2-1
  }));
}
export function ballistic(x,y,u,v,g,t){return [x+t*u,y+t*v+.5*g*t*t]}
