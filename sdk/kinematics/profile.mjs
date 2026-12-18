import {contactLayers} from './dynamics.mjs'
import {identity,bind,pose,attach,layers,audit} from './integrity.mjs'
export function performer(input,paint,extras=()=>[]){
 const spec=identity(input)
 for(const k of ['height','floor','span','hip','arm','fore','thigh','shin'])if(!(spec[k]>0&&Number.isFinite(spec[k])))throw Error(k)
 for(const color of Object.values(spec.palette))if(!/^#[0-9a-f]{6}$/i.test(color))throw Error('palette')
 const actor=bind(spec,paint)
 return (c,x,y,size,action={},items=[],range=[-Infinity,Infinity])=>{
 const p=pose(spec,action),s=size*spec.height,issues=audit(spec,p)
 const layersOf=layers(p,[...attach(spec,p),...extras(spec,p),...items])
 contactLayers(layersOf,action.contactPlanes)
 c.save()
 try{
 c.translate(x,y);c.scale(s,s)
 if(range[0]<0&&!action.noShadow){c.fillStyle='#50271038';c.beginPath();c.ellipse(0,0,115,11,0,0,Math.PI*2);c.fill()}
 c.translate((action.shift||0)*p.dir.c,p.offset-spec.floor)
 actor.draw(c,p,layersOf.filter(i=>i.z>=range[0]&&i.z<range[1]))
 }finally{c.restore()}
 return {p,issues,layersOf}
 }
}
