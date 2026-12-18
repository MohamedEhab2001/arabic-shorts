export function track(keys,angles=[]){
 if(keys.length<2||keys.some(([t,v],i)=>!Number.isFinite(t)||i&&t<=keys[i-1][0]||!Object.values(v).every(Number.isFinite)))throw Error('keyframe')
 const names=[...new Set(keys.flatMap(k=>Object.keys(k[1])))]
 return time=>{
 const i=Math.max(1,keys.findLastIndex(([t])=>time>=t)+1)
 const [a,v]=keys[Math.min(i-1,keys.length-2)],[b,w]=keys[Math.min(i,keys.length-1)]
 const u=Math.min(1,Math.max(0,(time-a)/(b-a))),s=u**3*(10+u*(-15+6*u))
 return Object.fromEntries(names.map(n=>{
 const x=v[n]??0,y=w[n]??0
 return [n,x+(angles.includes(n)?Math.atan2(Math.sin(y-x),Math.cos(y-x)):y-x)*s]
 }))
 }
}
