import assert from 'node:assert/strict'
import {periods,daylight,gains,sunlight,sunVector,shadePlate} from '../sdk/lighting/daylight.mjs'
import {lightLayer} from '../sdk/lighting/index.mjs'

assert.equal(periods.length,4)
for(const name of periods){
 const p=daylight(name)
 assert(Math.abs(Math.hypot(...sunVector(p))-1)<1e-10)
 const clip={min:[-1,.8,-1],max:[1,1,1]}
 const trans=sunlight({...p,azimuth:0,elevation:90},[clip])
 assert.equal(trans([0,0,0]),0)
 assert.equal(trans([0,1,0]),1)
 assert.equal(trans([4,0,0]),1)
 const out=shadePlate({width:1,height:1,data:Uint8Array.of(90,70,55,255)},p,()=>0)
 assert.equal(out.data[3],255)
 assert(Math.abs(out.data[0]-90*gains(p,.2,0)[0])<1.01)
 const frame=block=>{
    const layer={width:6,height:6,data:new Uint8ClampedArray(144).fill(144)}
    return lightLayer(layer,[],{...p,azimuth:0,elevation:30,transmission:()=>block}).data
 }
 const a=frame(0),b=frame(1)
 assert(a[0]<b[0]&&a[1]<b[1]&&a[3]===b[3])
 p.color[1]=0
 assert.notEqual(daylight(name).color[1],0)
}
assert.throws(()=>daylight('__proto__'))
assert.throws(()=>daylight('morning',{haze:-1}))
console.log('4 daylight looks, 3D blocker, silhouette, shadow color, invalid inputs')
