// Sampled damped oscillators. Baking at a fixed rate makes random access deterministic.
export function bake(channels,drive,duration,hz=120){
 if(!(duration>0&&hz>=60))throw Error('clock')
 const track={}
 for(const [name,{frequency,damping,gain,limit}] of Object.entries(channels)){
 const w=2*Math.PI*frequency
 if(!(w>0&&w/hz<.55&&damping>0&&damping<=1.2&&limit>0&&Number.isFinite(gain)))throw Error('spring')
 let x=0,v=0
 track[name]=Array.from({length:Math.ceil(duration*hz)+1},(_,i)=>{
 const target=drive(i/hz)*gain
 if(!Number.isFinite(target))throw Error('force')
 v+=(w*w*(target-x)-2*damping*w*v)/hz;x+=v/hz
 if(Math.abs(x)>limit){x=Math.sign(x)*limit;v=0}
 return x})
 }
 return t=>Object.fromEntries(Object.entries(track).map(([name,a])=>{
 const q=Math.min(a.length-1,Math.max(0,t*hz)),i=Math.floor(q)
 return [name,a[i]+((a[i+1]??a[i])-a[i])*(q-i)]
 }))
}
