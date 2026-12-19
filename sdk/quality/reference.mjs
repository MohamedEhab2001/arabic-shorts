// Store the complete identity and a signature of the art seen at each yaw.
// The renderer supplies signatures, so this module also works off the main thread.
export const turns=Object.freeze([0,45,90,135,180,-135,-90,-45])
function ordered(value){
 if(value===null||typeof value==='string'||typeof value==='boolean'||Number.isFinite(value))return value
 if(Array.isArray(value))return value.map(ordered)
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,ordered(value[k])]))
 throw TypeError('Expected serializable actor data')
}
export function reference(actor,signature,angles=turns){
 if(!actor.id||actor.revision==null||!angles.length||!angles.every(Number.isFinite)||
    new Set(angles.map(a=>((a%360)+360)%360)).size!==angles.length)throw TypeError('Invalid identity or repeated view')
 const views=angles.map(yaw=>{
   const digest=signature(yaw)
   if(typeof digest!=='string'||!digest.trim())throw TypeError('Missing view at '+yaw)
   return {yaw,digest}
 })
 return {version:1,actor:ordered(actor),views}
}
export function compareReference(ref,actor,signature){
 if(ref.version!==1)throw TypeError('Unknown reference version')
 const next=reference(actor,signature,ref.views.map(v=>v.yaw)),issues=[]
 if(JSON.stringify(ordered(ref.actor))!==JSON.stringify(next.actor))issues.push({code:'identity',actor:actor.id})
 ref.views.forEach(({yaw,digest},i)=>{
   if(digest!==next.views[i].digest)issues.push({code:'view',actor:actor.id,yaw})
 })
 return issues
}
