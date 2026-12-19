// The callback must draw into a cleared target on every invocation. Keep
// signatures only, avoiding a queue of full-resolution pixel buffers.
export async function repeatable(render,{digest,limit=6,minimum=2,accept=()=>true}={}){
 if(typeof render!=='function'||typeof digest!=='function'||typeof accept!=='function'||
   ![limit,minimum].every(Number.isSafeInteger)||minimum<2||limit<minimum||limit>64)
   throw TypeError('Invalid replay policy')
 const counts=new Map()
 for(let attempts=1;attempts<=limit;attempts++){
   const value=await render(attempts)
   if(!await accept(value))continue
   const key=await digest(value)
   if(typeof key!=='string'||!key.length)throw TypeError('Missing frame digest')
   const count=(counts.get(key)??0)+1
   counts.set(key,count)
   if(count>=minimum)return {value,attempts,digest:key,distinct:counts.size}
 }
 throw Error('Frame failed to reproduce in '+limit+' attempts')
}
