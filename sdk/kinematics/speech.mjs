// Timed viseme cues are optional. Raw PCM uses energy for jaw opening only.
const shapes={mid:[.52,.15],rest:[0,0],seal:[0,0],tip:[.26,.06],spread:[.38,0],tall:[.96,.02],round:[.61,.94],short:[.32,.18],teeth:[.17,0],bite:[.12,0]}
export function envelope(pcm,hz,rate=100){
 if(!(hz>=rate&&rate>0))throw Error('rate')
 return Array.from({length:Math.ceil(pcm.length*rate/hz)},(_,i)=>{
 const a=Math.floor(i*hz/rate),b=Math.min(pcm.length,Math.floor((i+1)*hz/rate))
 let sum=0;for(let j=a;j<b;j++)sum+=pcm[j]**2
 return Math.min(1,4*Math.sqrt(sum/Math.max(1,b-a)))
 })
}
export function talk(rows,id,t){
 const row=rows.find(r=>!r.offscreen&&r.r===id&&t>=r.t&&t<r.t+r.d)
 if(!row)return {open:0,round:0,speaking:false,energy:0}
 const u=t-row.t,{keys=[],rate,env}=row.voice,k=Math.floor(u*rate)
 const energy=env.slice(Math.max(0,k-2),k+3).reduce((a,b)=>a+b,0)/5
 const i=keys.findLastIndex(x=>x[0]<=u)
 const a=keys[i]??[0,'rest',0],b=keys[i+1]??[row.d,'rest',0]
 const mix=Math.max(0,Math.min(1,.5+(u-(a[0]+b[0])/2)/.06))
 const shape=(p,j)=>(shapes[p[1]]??shapes.short)[j]*Math.min(1,p[2]??1)
 const val=j=>shape(a,j)*(1-mix)+shape(b,j)*mix
 return {speaking:true,energy,open:keys.length?val(0)*Math.min(1,energy*1.7):energy*.79,round:val(1),brow:3*energy,tilt:.041*Math.sin(9*u)*energy}
}
